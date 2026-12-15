package vn.smartnest;

import static vn.smartnest.Json.*;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class Store {

    final JdbcTemplate db;
    final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder();

    Store(JdbcTemplate db) {
        this.db = db;
    }

    List<Map<String, Object>> rows(String q, Object... args) {
        return db.queryForList(q, args);
    }

    Map<String, Object> one(String q, Object... args) {
        var result = rows(q, args);
        check(!result.isEmpty(), 404, "Không tìm thấy");
        return result.getFirst();
    }

    String role(String home, String user) {
        return str(one("select role from home_members where home=? and email=?", home, user), "role");
    }

    void owner(String h, String u) {
        check(role(h, u).equals("OWNER"), 403, "Chỉ chủ nhà được thực hiện");
    }

    void write(String h, String u) {
        check(!role(h, u).equals("VIEWER"), 403, "Bạn chỉ có quyền xem");
    }

    void audit(String home, String user, String action, Object detail) {
        db.update(
            "insert into audit(home,actor,action,details) values(?,?,?,?)",
            home,
            user,
            action,
            json(detail)
        );
    }

    void event(String command, String kind, Object data) {
        db.update("insert into events(command,kind,details) values(?,?,?)", command, kind, json(data));
    }

    Map<String, Object> device(String h, String d) {
        return one(
            "select *,sampled is null or sampled < now()-interval '15 seconds' as stale from devices where home=? and id=?",
            h,
            d
        );
    }

    public void seed() {
        if (!rows("select 1 from users limit 1").isEmpty()) return;
        for (String name : List.of("owner", "member", "viewer", "other")) {
            String u = name + "@nest.local";
            db.update("insert into users values(?,?)", u, bcrypt.encode(System.getenv("DEMO_PASSWORD")));
            db.update(
                "insert into home_members values(?,?,?)",
                name.equals("other") ? "home-b" : "home-a",
                u,
                name.equals("other") ? "OWNER" : name.toUpperCase()
            );
        }
        try (var stream = Store.class.getResourceAsStream("/devices.json")) {
            for (Map<String, Object> d : mapper.readValue(
                stream,
                new tools.jackson.core.type.TypeReference<List<Map<String, Object>>>() {}
            )) {
                String room = str(d, "room"),
                    kind = str(d, "kind");
                int slot = num(d, "slot", -1);
                String metric = switch (slot) {
                    case 13, 23, 75 -> "temperature";
                    case 14, 24, 56 -> "humidity";
                    default -> null;
                };
                db.update("insert into rooms values('home-a',?) on conflict do nothing", room);
                db.update(
                    "insert into devices(home,id,room,name,kind,slot,aliases,power,level,reading,metric) values('home-a',?,?,?,?,?,?,?,?,?,?)",
                    "d" + slot,
                    room,
                    d.get("name"),
                    kind,
                    slot,
                    d.get("aliases"),
                    Boolean.TRUE.equals(d.get("value")),
                    d.get("level"),
                    kind.equals("read") ? str(d, "value") : null,
                    metric
                );
            }
        } catch (java.io.IOException ex) {
            throw new IllegalStateException(ex);
        }
        db.update("insert into rooms values('home-b','Phòng khách')");
        db.update(
            "insert into devices(home,id,room,name,kind) values('home-b','b0','Phòng khách','Đèn trần','light')"
        );
        db.update(
            "insert into rules(id,home,owner,device,sensor,high,low,samples,speed,pause) values('fan-bedroom','home-a','owner@nest.local','d5','d23',32,27,3,2,15)"
        );
    }
}
