package vn.smartnest;

import static vn.smartnest.Json.*;

import jakarta.servlet.http.HttpSession;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/homes/{h}")
class ScheduleApi {

    final Engine e;
    final Store s;
    final Instant boot = Instant.now();

    ScheduleApi(Engine e, Store store) {
        this.e = e;
        this.s = store;
    }

    @GetMapping("/schedules")
    Object list(@PathVariable String h, HttpSession session) {
        String user = Access.user(session);
        boolean owner = s.role(h, user).equals("OWNER");
        return s.rows(
            "select * from schedules where home=? and (actor=? or ?) order by (status='WAITING') desc,due desc limit 100",
            h,
            user,
            owner
        );
    }

    @PostMapping("/schedules")
    Object create(@PathVariable String h, @RequestBody Map<String, Object> data, HttpSession session) {
        String user = Access.user(session),
            d = str(data, "device");
        s.write(h, user);
        var device = s.device(h, d);
        check(
            flag(device, "enabled", false) &&
                !str(device, "kind").equals("read") &&
                data.get("power") instanceof Boolean,
            422,
            "Thiết bị không hợp lệ"
        );
        Instant due;
        try {
            due = Instant.parse(str(data, "due"));
        } catch (Exception ex) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.BAD_REQUEST,
                "Sai thời gian"
            );
        }
        var now = Instant.now();
        check(
            due.isAfter(now) && due.isBefore(now.plus(Duration.ofDays(30))),
            422,
            "Chọn lịch trong 30 ngày tới"
        );
        String id = id();
        s.db.update(
            "insert into schedules(id,home,device,actor,due,requested_power) values(?,?,?,?,?,?)",
            id,
            h,
            d,
            user,
            Timestamp.from(due),
            data.get("power")
        );
        s.audit(h, user, "SCHEDULE_CREATE", id);
        return Map.of("id", id);
    }

    @DeleteMapping("/schedules/{id}")
    void cancel(@PathVariable String h, @PathVariable String id, HttpSession session) {
        String user = Access.user(session);
        boolean owner = s.role(h, user).equals("OWNER");
        check(
            s.db.update(
                    "update schedules set status='CANCELLED' where home=? and id=? and (actor=? or ?) and status='WAITING'",
                    h,
                    id,
                    user,
                    owner
                ) ==
                1,
            409,
            "Lịch không còn chờ hoặc ngoài quyền"
        );
        s.audit(h, user, "SCHEDULE_CANCEL", id);
    }

    @Scheduled(fixedDelay = 1000)
    void dispatch() {
        if (e.wire == null) return;
        s.db.update(
            "update schedules set status='MISSED' where status='WAITING' and (due<? or due<now()-interval '10 seconds')",
            Timestamp.from(boot)
        );
        s.db.update(
            "update schedules set status='UNKNOWN' where status='CLAIMED' and due<?",
            Timestamp.from(boot)
        );
        for (var r : s.rows(
            "update schedules set status='CLAIMED' where status='WAITING' and due<=now() returning *"
        )) {
            String job = str(r, "id"),
                h = str(r, "home"),
                actor = str(r, "actor");
            String cid = null,
                decision = "SKIPPED";
            try {
                cid = e.command(
                    h,
                    str(r, "device"),
                    actor,
                    "timer-" + job,
                    "SCHEDULE",
                    Map.of("power", r.get("requested_power"))
                );
                decision = "DISPATCHED";
            } catch (RuntimeException ex) {
                s.audit(h, actor, "SCHEDULE_SKIPPED", job);
            }
            s.db.update("update schedules set status=?, command=? where id=?", decision, cid, job);
            e.access.push(h, "schedule.updated");
        }
    }

    @GetMapping("/devices/{id}/hourly")
    Object history(@PathVariable String h, @PathVariable String id, HttpSession session) {
        s.role(h, Access.user(session));
        s.device(h, id);
        return s.rows(
            """
            select date_bin(interval '1 hour',at,now()) as bucket,
            round(avg(value)::numeric,2) as mean,min(value) as min,max(value) as max,count(*) as samples
            from readings where home=? and device=? and at>now()-interval '24 hours'
            group by bucket order by bucket
            """,
            h,
            id
        );
    }
}
