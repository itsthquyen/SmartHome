package vn.smartnest;

import static vn.smartnest.Json.*;

import jakarta.servlet.http.*;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class Api {

    final Engine e;
    final Store s;
    final Assistant chat;

    Api(Engine e, Store s, Assistant chat) {
        this.e = e;
        this.s = s;
        this.chat = chat;
    }

    String actor(HttpSession session) {
        return Access.user(session);
    }

    @GetMapping("/csrf")
    Object csrf(HttpSession session) {
        return Map.of("csrf", Access.csrf(session));
    }

    @PostMapping("/auth/login")
    Object login(@RequestBody Map<String, Object> input, HttpServletRequest req) {
        var u = s.rows("select * from users where email=?", str(input, "email"));
        String pass = str(input, "password");
        check(
            !u.isEmpty() && pass.length() <= 72 && s.bcrypt.matches(pass, str(u.getFirst(), "password_hash")),
            401,
            "Sai tài khoản hoặc mật khẩu"
        );
        req.getSession().invalidate();
        var session = req.getSession(true);
        session.setAttribute("user", str(input, "email"));
        session.setAttribute("sessionRef", session);
        return me(session);
    }

    @PostMapping("/auth/logout")
    void logout(HttpSession session) {
        session.invalidate();
    }

    @GetMapping("/me")
    Object me(HttpSession session) {
        return Map.of(
            "email",
            actor(session),
            "csrf",
            Access.csrf(session),
            "homes",
            homes(session),
            "demo",
            demo(),
            "ai",
            chat.available()
        );
    }

    @GetMapping("/homes")
    Object homes(HttpSession session) {
        return s.rows(
            "select id,name,role from homes join home_members m on m.home=id where email=? order by id",
            actor(session)
        );
    }

    @GetMapping("/homes/{h}/rooms")
    Object rooms(@PathVariable String h, HttpSession session) {
        s.role(h, actor(session));
        return s.rows("select name from rooms where home=? order by name", h);
    }

    @PostMapping("/homes/{h}/rooms")
    void room(@PathVariable String h, @RequestBody Map<String, Object> input, HttpSession session) {
        s.owner(h, actor(session));
        s.db.update("insert into rooms values(?,?)", h, name(str(input, "name")));
        e.access.push(h, "room.updated");
    }

    @GetMapping("/homes/{h}/members")
    Object members(@PathVariable String h, HttpSession session) {
        s.owner(h, actor(session));
        return s.rows("select email,role from home_members where home=? order by email", h);
    }

    @PatchMapping("/homes/{h}/members")
    void changeMember(@PathVariable String h, @RequestBody Map<String, Object> input, HttpSession session) {
        synchronized (e) {
            String u = actor(session),
                target = str(input, "email"),
                role = str(input, "role");
            s.owner(h, u);
            check(
                !u.equals(target) && Set.of("VIEWER", "MEMBER", "OWNER", "REMOVE").contains(role),
                422,
                "Không thể thay đổi vai trò"
            );
            s.one("select email from users where email=?", target);
            if (role.equals("REMOVE")) s.db.update(
                "delete from home_members where home=? and email=?",
                h,
                target
            );
            else s.db.update(
                "insert into home_members values(?,?,?) on conflict(home,email) do update set role=excluded.role",
                h,
                target,
                role
            );
            if (!role.equals("OWNER")) s.db.update(
                "update rules set enabled=false,status='OWNER_REVOKED',version=version+1 where home=? and owner=?",
                h,
                target
            );
            s.audit(h, u, "MEMBERSHIP", input);
            e.access.push(h, "membership.updated");
        }
    }

    @GetMapping("/homes/{h}/devices")
    Object devices(@PathVariable String h, HttpSession session) {
        s.role(h, actor(session));
        var rows = s.rows(
            "select home,id,name,kind,slot,aliases,room,power,level,reading,metric,enabled,connected,seen,sampled,metric is not null and (sampled is null or sampled<now()-interval '15 seconds') as stale,(select c.id from commands c where c.home=d.home and c.device=d.id and status in ('PENDING','SENT')) pending from devices d where home=? order by slot nulls last,id",
            h
        );
        for (var d : rows) {
            d.put("online", e.online(d));
            d.put("physical", board(h, str(d, "id")));
        }
        return rows;
    }

    @PostMapping("/homes/{h}/devices")
    Object create(@PathVariable String h, @RequestBody Map<String, Object> in, HttpSession session) {
        s.owner(h, actor(session));
        String d = id(),
            kind = str(in, "kind");
        check(
            Set.of("light", "dim", "fan", "ac", "tv", "audio", "shade", "power", "read").contains(kind),
            422,
            "Loại không hỗ trợ"
        );
        String room = name(str(in, "room"));
        s.one("select name from rooms where home=? and name=?", h, room);
        s.db.update(
            "insert into devices(home,id,name,room,kind,level,reading) values(?,?,?,?,?,?,?)",
            h,
            d,
            name(str(in, "name")),
            room,
            kind,
            defaultLevel(kind),
            kind.equals("read") ? "Chưa có dữ liệu" : null
        );
        s.audit(h, actor(session), "CREATE", d);
        e.config();
        e.access.push(h, "device.updated");
        return Map.of("id", d);
    }

    @PatchMapping("/homes/{h}/devices/{d}")
    void update(
        @PathVariable String h,
        @PathVariable String d,
        @RequestBody Map<String, Object> in,
        HttpSession session
    ) {
        synchronized (e) {
            s.owner(h, actor(session));
            var current = s.device(h, d);
            String room = in.containsKey("room") ? name(str(in, "room")) : str(current, "room");
            s.one("select name from rooms where name=? and home=?", room, h);
            s.db.update(
                "update devices set name=?,room=?,enabled=? where home=? and id=?",
                in.containsKey("name") ? name(str(in, "name")) : current.get("name"),
                room,
                flag(in, "enabled", flag(current, "enabled", true)),
                h,
                d
            );
            s.audit(h, actor(session), "UPDATE " + d, in);
            e.config();
            e.access.push(h, "device.updated");
        }
    }

    @GetMapping("/homes/{h}/devices/{d}/readings")
    Object readings(
        @PathVariable String h,
        @PathVariable String d,
        HttpSession session,
        @RequestParam(required = false) Instant from,
        @RequestParam(required = false) Instant to,
        @RequestParam(defaultValue = "0") int page
    ) {
        s.role(h, actor(session));
        s.device(h, d);
        check(page >= 0 && page < 10000, 422, "Sai trang");
        return s.rows(
            "select metric,value,at,seq from readings where home=? and device=? and at between ? and ? order by at desc limit 200 offset ?",
            h,
            d,
            Timestamp.from(from == null ? Instant.now().minusSeconds(86400) : from),
            Timestamp.from(to == null ? Instant.now() : to),
            page * 200
        );
    }

    @PostMapping("/homes/{h}/devices/{d}/commands")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Object command(
        @PathVariable String h,
        @PathVariable String d,
        @RequestBody Map<String, Object> in,
        @RequestHeader("Idempotency-Key") String key,
        HttpSession session
    ) {
        return Map.of("commandId", e.command(h, d, actor(session), key, "MANUAL", in));
    }

    @GetMapping("/homes/{h}/commands")
    Object history(@PathVariable String h, @RequestParam Map<String, String> filter, HttpSession session) {
        s.role(h, actor(session));
        var args = new ArrayList<Object>();
        args.add(h);
        String sql =
            "select c.*,d.name,d.room from commands c join devices d on d.home=c.home and d.id=c.device where c.home=?";
        for (String field : List.of("device", "source", "status", "actor", "id", "room")) {
            if (!str(filter, field).isBlank()) {
                sql += field.equals("room") ? " and d.room=?" : " and c." + field + "=?";
                args.add(filter.get(field));
            }
        }
        if (filter.containsKey("from")) {
            sql += " and issued>=?::timestamptz";
            args.add(filter.get("from"));
        }
        if (filter.containsKey("to")) {
            sql += " and issued<=?::timestamptz";
            args.add(filter.get("to"));
        }
        check(filter.getOrDefault("page", "0").matches("[0-9]{1,4}"), 422, "Sai trang");
        int page = Integer.parseInt(filter.getOrDefault("page", "0"));
        check(page >= 0 && page < 10000, 422, "Sai trang");
        args.add(page * 100);
        return s.rows(sql + " order by issued desc limit 100 offset ?", args.toArray());
    }

    @GetMapping("/homes/{h}/commands/{cid}")
    Object details(@PathVariable String h, @PathVariable String cid, HttpSession session) {
        boolean lab = s.role(h, actor(session)).equals("OWNER") && demo();
        var c = s.one(
            "select *,id as \"commandId\",issued as \"issuedAt\",expires as \"expiresAt\" from commands where id=? and home=?",
            cid,
            h
        );
        c.put(
            "events",
            s.rows(
                "select kind,at,details from events where command=? and (kind<>'SIMULATOR' or ?) order by id",
                cid,
                lab
            )
        );
        return c;
    }

    @PostMapping("/homes/{h}/lab/{d}")
    void lab(
        @PathVariable String h,
        @PathVariable String d,
        @RequestBody Map<String, Object> in,
        HttpSession session
    ) {
        s.owner(h, actor(session));
        check(demo() && !board(h, d), 403, "Chỉ dành cho giả lập");
        s.device(h, d);
        String mode = str(in, "mode");
        check(Set.of("OFFLINE", "ONLINE", "PAUSE", "VALUE", "RESET").contains(mode), 422, "Sai chế độ");
        if (mode.equals("VALUE")) check(in.get("value") instanceof Number, 422, "Thiếu giá trị");
        e.wire.send(
            "smartnest/lab/control",
            Map.of("home", h, "device", d, "mode", mode, "value", in.getOrDefault("value", 0)),
            1,
            false
        );
    }

    @PostMapping("/homes/{h}/chat/messages")
    Object message(@PathVariable String h, @RequestBody Map<String, Object> input, HttpSession session) {
        s.role(h, actor(session));
        return chat.answer(h, actor(session), input, session);
    }

    @DeleteMapping("/homes/{h}/chat/messages")
    void forget(@PathVariable String h, HttpSession session) {
        s.role(h, actor(session));
        session.removeAttribute("conversation");
        s.db.update("delete from chats where home=? and actor=?", h, actor(session));
    }

    @GetMapping("/homes/{h}/automation")
    Object automation(@PathVariable String h, HttpSession session) {
        s.role(h, actor(session));
        return Map.of(
            "enabled",
            s.one("select automation_enabled from homes where id=?", h).get("automation_enabled"),
            "rules",
            s.rows("select * from rules where home=? order by id", h)
        );
    }

    @PatchMapping("/homes/{h}/automation")
    void global(@PathVariable String h, @RequestBody Map<String, Object> in, HttpSession session) {
        synchronized (e) {
            check(in.containsKey("enabled"), 422, "Thiếu enabled");
            e.rules.global(h, actor(session), flag(in, "enabled", false));
            e.access.push(h, "automation.updated");
        }
    }

    @PostMapping("/homes/{h}/automation/rules")
    Object createRule(@PathVariable String h, @RequestBody Map<String, Object> in, HttpSession session) {
        return save(h, null, in, session);
    }

    @PatchMapping("/homes/{h}/automation/rules/{rid}")
    Object save(
        @PathVariable String h,
        @PathVariable(required = false) String rid,
        @RequestBody Map<String, Object> in,
        HttpSession session
    ) {
        synchronized (e) {
            String key = e.rules.save(h, actor(session), rid, in);
            e.access.push(h, "automation.updated");
            return Map.of("id", key);
        }
    }

    @GetMapping("/homes/{h}/automation/rules/{rid}/runs")
    Object runs(@PathVariable String h, @PathVariable String rid, HttpSession session) {
        s.role(h, actor(session));
        s.one("select id from rules where id=? and home=?", rid, h);
        return s.rows("select * from runs where rule=? order by id desc limit 20", rid);
    }
}
