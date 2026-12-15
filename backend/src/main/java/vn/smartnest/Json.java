package vn.smartnest;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

final class Json {

    static final JsonMapper mapper = JsonMapper.builder().build();

    static String json(Object value) {
        return mapper.writeValueAsString(value);
    }

    static Map<String, Object> parse(String s) {
        return mapper.readValue(s, new TypeReference<Map<String, Object>>() {});
    }

    static String id() {
        return UUID.randomUUID().toString();
    }

    static String str(Map<?, ?> m, String key) {
        return Objects.toString(m.get(key), "").strip();
    }

    static int num(Map<?, ?> m, String key, int fallback) {
        if (!m.containsKey(key)) return fallback;
        check(m.get(key) instanceof Integer, 422, "Cần số nguyên cho " + key);
        return (int) m.get(key);
    }

    static boolean flag(Map<?, ?> m, String key, boolean fallback) {
        if (!m.containsKey(key)) return fallback;
        check(m.get(key) instanceof Boolean, 422, "Cần true/false cho " + key);
        return (boolean) m.get(key);
    }

    static void check(boolean ok, int status, String message) {
        if (!ok) throw new ResponseStatusException(HttpStatus.valueOf(status), message);
    }

    static String name(String n) {
        check(!n.isBlank() && n.length() <= 60 && !n.matches(".*[<>\\p{Cntrl}].*"), 422, "Tên không hợp lệ");
        return n;
    }

    static boolean demo() {
        return Boolean.parseBoolean(System.getenv("DEMO_MODE"));
    }

    static boolean board(String home, String d) {
        return (
            Boolean.parseBoolean(System.getenv("BOARD_ENABLED")) &&
            home.equals("home-a") &&
            Set.of("d0", "d13", "d14").contains(d)
        );
    }

    static String topic(String home, String d) {
        return "smartnest/v1/" + home + "/" + d + "/";
    }

    static int defaultLevel(String k) {
        return switch (k) {
            case "dim" -> 70;
            case "fan" -> 1;
            case "tv", "audio" -> 30;
            case "ac" -> 26;
            default -> 0;
        };
    }

    static void validate(String kind, boolean power, int level) {
        check(
            switch (kind) {
                case "light", "power", "shade" -> level == 0;
                case "dim" -> level >= 1 && level <= 100;
                case "fan" -> level >= 1 && level <= 3;
                case "ac" -> level >= 16 && level <= 30;
                case "tv", "audio" -> level >= 0 && level <= 100;
                default -> false;
            },
            422,
            "Thiết bị chỉ đọc hoặc mức ngoài giới hạn"
        );
    }
}
