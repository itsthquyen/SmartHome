package vn.smartnest;

import static vn.smartnest.Json.*;

import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
class Engine implements ApplicationRunner {

    final Store store;
    final Access access;
    final JdbcTemplate db;
    final TransactionTemplate tx;
    final Rules rules;
    Wire wire;
    volatile long heartbeat = 0;
    boolean online;
    final Set<String> dirty = new HashSet<>();

    Engine(Store s, Access a, TransactionTemplate tx, Rules rules) {
        this.store = s;
        access = a;
        db = s.db;
        this.tx = tx;
        this.rules = rules;
    }

    public synchronized void run(ApplicationArguments args) throws Exception {
        tx.executeWithoutResult(status -> store.seed());
        db.update("update devices set connected=false");
        wire = new Wire(
            "backend",
            new String[] {
                "smartnest/v1/+/+/state",
                "smartnest/v1/+/+/availability",
                "smartnest/v1/+/+/ack",
                "smartnest/v1/+/+/telemetry",
                "smartnest/lab/log",
                "smartnest/lab/online",
            },
            this::config,
            this::receive
        );
        wire.start();
    }

    synchronized void config() {
        if (wire == null || !wire.client.isConnected()) return;
        var list = store.rows(
            "select home,id,kind,power,level,reading,metric from devices where enabled order by home,id"
        );
        wire.send("smartnest/lab/config", list, 1, true);
    }

    boolean online(Map<String, Object> d) {
        if (wire == null || !wire.client.isConnected() || !flag(d, "enabled", false)) return false;
        if (board(str(d, "home"), str(d, "id"))) return (
            flag(d, "connected", false) && (str(d, "id").equals("d0") || !flag(d, "stale", true))
        );
        return System.currentTimeMillis() - heartbeat < 16000 && flag(d, "connected", false);
    }

    synchronized String command(
        String h,
        String device,
        String actor,
        String key,
        String source,
        Map<String, Object> args
    ) {
        store.write(h, actor);
        check(!key.isBlank() && key.length() <= 128, 400, "Cần Idempotency-Key");
        var d = store.device(h, device);
        check(args.get("power") instanceof Boolean, 422, "Cần trạng thái nguồn");
        boolean on = (boolean) args.get("power");
        int level = num(args, "level", num(d, "level", 0));
        String kind = str(d, "kind"),
            fault = str(args, "fault");
        validate(kind, on, level);
        if (!fault.isEmpty()) {
            store.owner(h, actor);
            check(
                demo() &&
                    !board(h, device) &&
                    Set.of(
                        "DROP_ACK",
                        "DROP_CMD",
                        "WRONG_ID",
                        "WRONG_VALUE",
                        "LATE",
                        "REJECT",
                        "DUPLICATE"
                    ).contains(fault),
                403,
                "Không cho phép giả lập lỗi"
            );
        }
        String action = switch (kind) {
            case "fan" -> "SET_SPEED";
            case "dim" -> "SET_BRIGHTNESS";
            case "tv", "audio" -> "SET_VOLUME";
            case "ac" -> "SET_TEMPERATURE";
            case "shade" -> "SET_COVER";
            default -> "SET_POWER";
        };
        var payload = Map.of("power", on, "level", level);
        var old = store.rows("select * from commands where actor=? and request_key=?", actor, key);
        if (!old.isEmpty()) {
            var row = old.getFirst();
            var msg = parse(str(row, "payload"));
            check(
                h.equals(row.get("home")) &&
                    device.equals(row.get("device")) &&
                    fault.equals(msg.get("fault")) &&
                    source.equals(row.get("source")) &&
                    (args.containsKey("level")
                        ? payload.equals(msg.get("params"))
                        : !Boolean.TRUE.equals(msg.get("explicitLevel")) &&
                          Objects.equals(on, parse(json(msg.get("params"))).get("power"))),
                409,
                "Khóa lặp với dữ liệu khác"
            );
            return str(row, "id");
        }
        check(online(d), 409, "Thiết bị đang ngoại tuyến hoặc bị vô hiệu hóa");
        String cid = id();
        Instant now = Instant.now(),
            expires = now.plusSeconds(5);
        var msg = Map.of(
            "commandId",
            cid,
            "issuedAt",
            now.toString(),
            "expiresAt",
            expires.toString(),
            "schemaVersion",
            1,
            "action",
            action,
            "params",
            payload,
            "fault",
            fault,
            "explicitLevel",
            args.containsKey("level")
        );
        tx.executeWithoutResult(txStatus -> {
            db.update(
                "insert into commands(id,home,device,actor,source,request_key,payload,status,issued,expires) values(?,?,?,?,?,?,?,'PENDING',?,?)",
                cid,
                h,
                device,
                actor,
                source,
                key,
                json(msg),
                Timestamp.from(now),
                Timestamp.from(expires)
            );
            store.event(cid, "PENDING", payload);
            if (!source.equals("AUTOMATION")) {
                db.update(
                    "update rules set paused_until=now()+pause*interval '1 minute' where home=? and device=?",
                    h,
                    device
                );
                rules.clear(h, device);
            }
        });
        try {
            wire.send(topic(h, device) + "cmd", msg, 1, false);
            store.event(cid, "PUBACK", Map.of());
            db.update("update commands set status='SENT' where id=? and status='PENDING'", cid);
            if (fault.equals("DUPLICATE")) wire.send(topic(h, device) + "cmd", msg, 1, false);
        } catch (IllegalStateException ex) {
            store.event(cid, "PUBLISH_UNKNOWN", Map.of());
        }
        dirty.add(h);
        return cid;
    }

    synchronized void receive(String t, String body) {
        if (t.equals("smartnest/lab/online")) {
            boolean up = body.equals("true");
            boolean recover = up && System.currentTimeMillis() - heartbeat >= 16000;
            heartbeat = up ? System.currentTimeMillis() : 0;
            if (recover) config();
            return;
        }
        if (t.equals("smartnest/lab/log")) {
            if (demo()) {
                var m = parse(body);
                db.update(
                    "insert into events(command,kind,details) select id,'SIMULATOR',? from commands where id=?",
                    body,
                    str(m, "commandId")
                );
            }
            return;
        }
        String[] a = t.split("/");
        if (a.length != 5) return;
        String h = a[2],
            device = a[3],
            type = a[4];
        if (type.equals("availability")) {
            db.update(
                "update devices set connected=? where home=? and id=?",
                body.equals("true") || body.equals("online"),
                h,
                device
            );
            dirty.add(h);
            return;
        }
        var m = parse(body);
        var d = store.device(h, device);
        if (!flag(d, "enabled", false)) return;
        if (type.equals("ack")) {
            ack(h, device, m);
            return;
        }
        String boot = str(m, "bootId");
        if (boot.isBlank() || !(m.get("seq") instanceof Number n) || n.longValue() < 0) return;
        long seq = n.longValue();
        String guard = " where home=? and id=? and not (?=any(retired)) and (boot is distinct from ? or seq<?)";
        String common =
            "update devices set connected=true,seen=now(),retired=case when boot is not null and boot<>? then array_append(retired,boot) else retired end,boot=?,seq=?,";
        if (type.equals("state")) {
            var reported = parse(json(m.get("reported")));
            boolean power = flag(reported, "power", false);
            int level = num(reported, "level", 0);
            if (!"read".equals(d.get("kind"))) validate(str(d, "kind"), power, level);
            db.update(
                common + "power=?,level=?" + guard,
                boot,
                boot,
                seq,
                power,
                level,
                h,
                device,
                boot,
                boot,
                seq
            );
            // A fresh session may resend the last known state with the same sequence.
            db.update(
                "update devices set connected=true where home=? and id=? and boot=? and seq=?",
                h,
                device,
                boot,
                seq
            );
        } else if (type.equals("telemetry")) {
            if (!(m.get("value") instanceof Number number)) return;
            double v = number.doubleValue();
            String metric = str(m, "metric");
            if (
                !metric.equals(d.get("metric")) ||
                !Double.isFinite(v) ||
                (metric.equals("humidity") ? (v < 0 || v > 100) : (v < -40 || v > 85))
            ) return;
            boolean ok = Boolean.TRUE.equals(
                tx.execute(status -> {
                    int changed = db.update(
                        common + "reading=?,sampled=now()" + guard,
                        boot,
                        boot,
                        seq,
                        v + (metric.equals("temperature") ? "°C" : "%"),
                        h,
                        device,
                        boot,
                        boot,
                        seq
                    );
                    if (changed == 1) db.update(
                        "insert into readings(home,device,boot,seq,metric,value) values(?,?,?,?,?,?)",
                        h,
                        device,
                        boot,
                        seq,
                        metric,
                        v
                    );
                    return changed == 1;
                })
            );
            if (ok && metric.equals("temperature")) rules.evaluate(this, h, device, seq, v);
        }
        dirty.add(h);
    }

    void ack(String h, String device, Map<String, Object> m) {
        String cid = str(m, "commandId");
        var rows = store.rows("select * from commands where id=? and home=? and device=?", cid, h, device);
        if (rows.isEmpty()) return;
        var c = rows.getFirst();
        if (Instant.now().isAfter(((Timestamp) c.get("expires")).toInstant())) {
            store.event(cid, "LATE_ACK", m);
            return;
        }
        if (!Set.of("PENDING", "SENT").contains(c.get("status"))) return;
        boolean ok = "APPLIED".equals(m.get("result"));
        if (
            num(m, "schemaVersion", 0) != 1 ||
            (!ok && !"REJECTED".equals(m.get("result"))) ||
            (ok && !Objects.equals(parse(str(c, "payload")).get("params"), m.get("reported")))
        ) {
            store.event(cid, "INVALID_ACK", m);
            return;
        }
        String status = ok ? "CONFIRMED" : "FAILED";
        tx.executeWithoutResult(txStatus -> {
            db.update("update commands set status=?,acknowledged=now() where id=?", status, cid);
            store.event(cid, status, m);
            if (ok && "AUTOMATION".equals(c.get("source"))) db.update(
                "update rules set failures=0,cooldown=null where home=? and device=?",
                h,
                device
            );
        });
        dirty.add(h);
    }

    @Scheduled(fixedDelay = 250)
    synchronized void sweep() {
        if (wire == null) return;
        for (var c : store.rows(
            "update commands set status='TIMED_OUT' where expires<=now() and status in ('PENDING','SENT') returning *"
        )) {
            store.event(str(c, "id"), "TIMED_OUT", Map.of());
            if ("AUTOMATION".equals(c.get("source"))) db.update(
                "update rules set failures=failures+1,cooldown=now()+interval '60 seconds',status=case when failures>=2 then 'ERROR' else 'COOLDOWN' end where home=? and device=?",
                c.get("home"),
                c.get("device")
            );
            dirty.add(str(c, "home"));
        }
        boolean up = wire.client.isConnected() && System.currentTimeMillis() - heartbeat < 16000;
        if (online != up) {
            online = up;
            dirty.addAll(db.queryForList("select id from homes", String.class));
        }
        for (String h : dirty) access.push(h, "device.state");
        dirty.clear();
    }

    @Scheduled(fixedDelay = 86400000, initialDelay = 60000)
    void prune() {
        db.update("delete from readings where at < now()-interval '30 days'");
        db.update("delete from chats where at < now()-interval '30 days'");
        db.update("delete from runs where at < now()-interval '30 days'");
    }

    @Scheduled(fixedDelay = 5000)
    synchronized void stale() {
        if (wire == null) return;
        for (var s : store.rows(
            "select distinct r.home,r.sensor from rules r join devices d on d.home=r.home and d.id=r.sensor where sampled is null or sampled<now()-interval '15 seconds'"
        )) {
            rules.evaluate(this, str(s, "home"), str(s, "sensor"), -1, null);
        }
    }
}
