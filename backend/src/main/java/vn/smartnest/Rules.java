package vn.smartnest;

import static vn.smartnest.Json.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
class Rules {

    final Store s;
    final JdbcTemplate db;
    final Map<String, Integer> counts = new ConcurrentHashMap<>();

    Rules(Store s) {
        this.s = s;
        db = s.db;
    }

    void clear(String h, String d) {
        counts.remove(h + "/" + d);
    }

    void global(String h, String u, boolean enabled) {
        s.owner(h, u);
        boolean before = flag(
            s.one("select automation_enabled from homes where id=?", h),
            "automation_enabled",
            false
        );
        db.update("update homes set automation_enabled=? where id=?", enabled, h);
        counts.keySet().removeIf(k -> k.startsWith(h + "/"));
        s.audit(h, u, "HOME_SWITCH", Map.of("before", before, "enabled", enabled));
    }

    String save(String h, String u, String rid, Map<String, Object> input) {
        s.owner(h, u);
        boolean create = rid == null;
        var old = create
            ? Map.<String, Object>of()
            : s.one("select * from rules where home=? and id=?", h, rid);
        if (create) rid = id();
        else check(
            num(input, "version", -1) == num(old, "version", 0),
            409,
            "Quy tắc đã thay đổi. Tải lại trước khi lưu."
        );
        String d = str(input, "device"),
            sensor = str(input, "sensor");
        if (d.isBlank()) d = str(old, "device");
        if (sensor.isBlank()) sensor = str(old, "sensor");
        var target = s.device(h, d);
        check(
            "fan".equals(target.get("kind")) &&
                flag(target, "enabled", false) &&
                "temperature".equals(s.device(h, sensor).get("metric")),
            422,
            "Chọn quạt và cảm biến nhiệt độ cùng nhà"
        );
        int high = num(input, "onAbove", num(old, "high", 32)),
            low = num(input, "offBelow", num(old, "low", 27)),
            samples = num(input, "samples", num(old, "samples", 3)),
            speed = num(input, "fanLevel", num(old, "speed", 2)),
            pause = num(input, "manualPauseMin", num(old, "pause", 15));
        boolean enabled = flag(input, "enabled", flag(old, "enabled", false));
        check(
            high >= 20 &&
                high <= 40 &&
                low >= 18 &&
                low <= 38 &&
                high - low >= 2 &&
                samples >= 1 &&
                samples <= 10 &&
                speed >= 1 &&
                speed <= 3 &&
                pause >= 0 &&
                pause <= 120,
            422,
            "Kiểm tra ngưỡng, khoảng cách ít nhất 2°C, số mẫu, mức quạt và thời gian tạm dừng"
        );
        if (create) db.update(
            "insert into rules(id,home,owner,device,sensor,high,low,samples,speed,pause,enabled) values(?,?,?,?,?,?,?,?,?,?,?)",
            rid,
            h,
            u,
            d,
            sensor,
            high,
            low,
            samples,
            speed,
            pause,
            enabled
        );
        else db.update(
            "update rules set device=?,sensor=?,high=?,low=?,samples=?,speed=?,pause=?,enabled=?,version=version+1,owner=?,failures=0,cooldown=null,status=? where id=?",
            d,
            sensor,
            high,
            low,
            samples,
            speed,
            pause,
            enabled,
            u,
            enabled ? "WAIT" : "RULE_OFF",
            rid
        );
        clear(h, d);
        s.audit(h, u, "RULE_CHANGE", Map.of("id", rid, "before", old, "change", input));
        return rid;
    }

    static int count(int previous, double v, int high, int low) {
        return v > high ? Math.max(0, previous) + 1 : v < low ? Math.min(0, previous) - 1 : 0;
    }

    void evaluate(Engine engine, String h, String sensor, long seq, Double value) {
        for (var rule : s.rows(
            """
            select r.*,automation_enabled,paused_until>now() as paused,cooldown>now() as cooling,
              exists(select 1 from commands where home=r.home and device=r.device and status in ('PENDING','SENT')) as busy,
              exists(select 1 from home_members where home=r.home and email=r.owner and role='OWNER') as authorized
              from rules r join homes on homes.id=r.home where r.home=? and r.sensor=?
            """,
            h,
            sensor
        )) {
            String d = str(rule, "device"),
                rid = str(rule, "id"),
                key = h + "/" + d,
                reason,
                cid = null;
            var target = s.device(h, d);
            int next = 0;
            if (!Boolean.TRUE.equals(rule.get("authorized"))) {
                db.update("update rules set enabled=false,version=version+1 where id=? and enabled", rid);
                reason = "OWNER_REVOKED";
            } else if (!flag(rule, "automation_enabled", false)) reason = "HOME_OFF";
            else if (!flag(rule, "enabled", false)) reason = "RULE_OFF";
            else if (num(rule, "failures", 0) >= 3) reason = "ERROR";
            else if (Boolean.TRUE.equals(rule.get("paused"))) reason = "PAUSED";
            else if (Boolean.TRUE.equals(rule.get("cooling"))) reason = "COOLDOWN";
            else if (value == null) reason = "STALE_DATA";
            else if (!engine.online(target) || !engine.online(s.device(h, sensor))) reason =
                "DEVICE_UNAVAILABLE";
            else if (flag(rule, "busy", false)) reason = "DEVICE_BUSY";
            else {
                next = count(counts.getOrDefault(key, 0), value, num(rule, "high", 32), num(rule, "low", 27));
                if (next == 0) reason = "IN_RANGE";
                else if (flag(target, "power", false) == (next > 0)) {
                    next = 0;
                    reason = "ALREADY_IN_STATE";
                } else if (Math.abs(next) < num(rule, "samples", 3)) reason = "COUNTING";
                else {
                    cid = engine.command(
                        h,
                        d,
                        str(rule, "owner"),
                        id(),
                        "AUTOMATION",
                        Map.of("power", next > 0, "level", rule.get("speed"))
                    );
                    reason = next > 0 ? "HOT" : "COLD";
                    next = 0;
                }
            }
            counts.put(key, next);
            db.update("update rules set status=? where id=?", reason, rid);
            db.update(
                "insert into runs(rule,seq,value,decision,reason,command) values(?,?,?,?,?,?)",
                rid,
                seq,
                value,
                cid == null ? "SKIP" : "FIRE",
                reason,
                cid
            );
        }
    }
}
