package vn.smartnest;

import static vn.smartnest.Json.*;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;

// The simulator has no database credentials. Only MQTT carries state and faults.
final class Simulator {

    final String boot = id();
    final Map<String, Map<String, Object>> devices = new HashMap<>();
    final Map<String, Map<String, Object>> replies = new LinkedHashMap<>();
    final Map<String, Double> overrides = new HashMap<>();
    final Set<String> offline = new HashSet<>(),
        paused = new HashSet<>();
    final ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor();
    Wire mqtt;
    long seq;

    void start() throws Exception {
        mqtt = new Wire(
            "simulator",
            new String[] { "smartnest/v1/+/+/cmd", "smartnest/lab/config", "smartnest/lab/control" },
            () -> mqtt.send("smartnest/lab/online", true, 1, true),
            this::receive
        );
        mqtt.start();
        timer.scheduleAtFixedRate(
            () -> {
                try {
                    tick();
                } catch (Exception ex) {
                    System.err.println(ex.getMessage());
                }
            },
            2,
            5,
            TimeUnit.SECONDS
        );
    }

    synchronized void tick() {
        if (!mqtt.client.isConnected()) return;
        for (var entry : devices.entrySet()) {
            String key = entry.getKey();
            if (offline.contains(key)) continue;
            var d = entry.getValue();
            if (!str(d, "metric").isBlank()) {
                if (!paused.contains(key)) {
                    double value = overrides.getOrDefault(
                        key,
                        Double.parseDouble(str(d, "reading").replaceAll("[^0-9.-]", ""))
                    );
                    mqtt.send(
                        key + "telemetry",
                        Map.of("bootId", boot, "seq", ++seq, "metric", d.get("metric"), "value", value),
                        0,
                        false
                    );
                }
            }
        }
        mqtt.send("smartnest/lab/online", true, 1, true);
    }

    Map<String, Object> snapshot(Map<String, Object> d) {
        return Map.of("power", d.get("power"), "level", d.get("level"));
    }

    void state(String key) {
        mqtt.send(
            key + "state",
            Map.of("bootId", boot, "seq", ++seq, "reported", snapshot(devices.get(key))),
            1,
            true
        );
    }

    synchronized void receive(String t, String body) {
        if (t.endsWith("/config")) {
            var next = new HashSet<String>();
            for (Map<String, Object> d : mapper.readValue(
                body,
                new tools.jackson.core.type.TypeReference<List<Map<String, Object>>>() {}
            )) {
                String h = str(d, "home"),
                    device = str(d, "id"),
                    key = topic(h, device);
                if (board(h, device)) continue;
                next.add(key);
                devices.putIfAbsent(key, d);
                if (!offline.contains(key)) state(key);
            }
            devices.keySet().retainAll(next);
            return;
        }
        var msg = parse(body);
        if (t.endsWith("/control")) {
            if (!demo()) return;
            String key = topic(str(msg, "home"), str(msg, "device"));
            if (!devices.containsKey(key)) return;
            switch (str(msg, "mode")) {
                case "OFFLINE" -> {
                    offline.add(key);
                    mqtt.send(key + "availability", false, 1, true);
                }
                case "ONLINE" -> {
                    offline.remove(key);
                    paused.remove(key);
                    mqtt.send(key + "availability", true, 1, true);
                    state(key);
                }
                case "PAUSE" -> paused.add(key);
                case "VALUE" -> {
                    overrides.put(key, ((Number) msg.get("value")).doubleValue());
                    paused.remove(key);
                }
                case "RESET" -> {
                    overrides.remove(key);
                    paused.remove(key);
                }
            }
            return;
        }
        String key = t.substring(0, t.length() - 3),
            cid = str(msg, "commandId");
        if (offline.contains(key) || !devices.containsKey(key) || cid.isBlank()) return;
        String fault = demo() ? str(msg, "fault") : "";
        if (fault.equals("DROP_CMD")) return;
        if (replies.containsKey(cid)) {
            mqtt.send(key + "ack", replies.get(cid), 1, false);
            return;
        }
        var d = devices.get(key);
        boolean ok = Instant.now().isBefore(Instant.parse(str(msg, "expiresAt"))) && !fault.equals("REJECT");
        var params = parse(json(msg.get("params")));
        if (ok) {
            boolean on = flag(params, "power", false);
            int level = num(params, "level", 0);
            validate(str(d, "kind"), on, level);
            d.put("power", on);
            d.put("level", level);
        }
        var appliedAt = Instant.now();
        var ack = Map.<String, Object>of(
            "schemaVersion",
            1,
            "bootId",
            boot,
            "seq",
            ++seq,
            "result",
            ok ? "APPLIED" : "REJECTED",
            "reported",
            snapshot(d),
            "commandId",
            cid
        );
        replies.put(cid, ack);
        if (replies.size() > 2048) replies.remove(replies.keySet().iterator().next());
        var ledger = Map.of(
            "commandId",
            cid,
            "applied",
            ok,
            "at",
            appliedAt.toString(),
            "reported",
            snapshot(d)
        );
        System.out.println(json(ledger));
        if (demo()) mqtt.send("smartnest/lab/log", ledger, 1, false);
        if (ok) state(key);
        switch (fault) {
            case "DROP_ACK" -> {}
            case "LATE" -> timer.schedule(() -> mqtt.send(key + "ack", ack, 1, false), 6, TimeUnit.SECONDS);
            case "WRONG_ID", "WRONG_VALUE" -> {
                var bad = new HashMap<>(ack);
                if (fault.equals("WRONG_ID")) bad.put("commandId", id());
                else bad.put("reported", Map.of("power", !flag(d, "power", false), "level", 0));
                mqtt.send(key + "ack", bad, 1, false);
            }
            default -> mqtt.send(key + "ack", ack, 1, false);
        }
    }
}
