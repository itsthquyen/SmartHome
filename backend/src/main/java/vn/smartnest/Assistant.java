package vn.smartnest;

import static vn.smartnest.Json.*;

import jakarta.servlet.http.HttpSession;
import java.text.Normalizer;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

@Service
class Assistant {

    final Store s;
    final Engine engine;
    final ObjectProvider<ChatModel> models;

    Assistant(Store s, Engine e, ObjectProvider<ChatModel> models) {
        this.s = s;
        engine = e;
        this.models = models;
    }

    boolean available() {
        return models.getIfAvailable() != null;
    }

    static String norm(String t) {
        return Normalizer.normalize(t.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
            .replaceAll("\\p{M}", "")
            .replace('đ', 'd')
            .strip()
            .replaceAll("[.!?]+$", "")
            .replaceAll("\\s+", " ");
    }

    static class Proposal {

        String proposed;

        @Tool(description = "Send a normalized Vietnamese phrase", returnDirect = true)
        public String propose(String phrase) {
            if (proposed != null) throw new IllegalArgumentException();
            proposed = phrase;
            return phrase;
        }
    }

    static class Context {

        String home, last, scope;
        long used;
        String verb;
        Integer level;
        List<String> ids = List.of();
        String lastCommand;
    }

    String model(String text, List<Map<String, Object>> devices) {
        var tool = new Proposal();
        // Only normalize language here. Java resolves the target against permitted devices.
        var task = CompletableFuture.supplyAsync(() -> {
            ChatClient.create(models.getObject())
                .prompt()
                .system("Use propose exactly once to normalize a single explicit Vietnamese request. For a query simply pass it to propose. Never invent a room or device.")
                .user(text)
                .options(org.springframework.ai.openai.OpenAiChatOptions.builder().toolChoice("required").maxTokens(48))
                .tools(tool)
                .call()
                .content();
            return tool.proposed;
        });
        try {
            return Objects.requireNonNull(task.get(30, TimeUnit.SECONDS));
        } catch (Exception ex) {
            System.err.println("Model unavailable: "+ex.getClass().getSimpleName());
            task.cancel(true);
            return null;
        }
    }

    static boolean matches(Map<String, Object> d, String text) {
        String name = norm(str(d, "name")),
            room = norm(str(d, "room")),
            kind = str(d, "kind");
        String without = text.endsWith(" " + room)
            ? text.substring(0, text.length() - room.length()).strip().replaceFirst(" o$", "")
            : text;
        if (name.equals(text) || name.equals(without)) return true;
        if (
            !without.isBlank() && Arrays.asList(norm(str(d, "aliases")).split("\\|")).contains(without)
        ) return true;
        return switch (without) {
            case "den" -> kind.equals("light") || kind.equals("dim");
            case "quat" -> kind.equals("fan") && name.startsWith("quat");
            case "loa" -> kind.equals("audio");
            case "o cam" -> name.startsWith("o cam");
            default -> false;
        };
    }

    String describe(Map<String, Object> d) {
        String status = "read".equals(d.get("kind"))
            ? str(d, "reading")
            : flag(d, "power", false)
                ? "bật" + (num(d, "level", 0) > 0 ? " · mức " + d.get("level") : "")
                : "tắt";
        Object at = d.get(d.get("metric") != null ? "sampled" : "seen");
        return (
            d.get("name") +
            " · " +
            d.get("room") +
            " — " +
            (at == null ? "chưa có số đo" : status + " lúc " + at + " UTC") +
            (flag(d, "stale", false) && d.get("metric") != null ? " · dữ liệu cũ" : "") +
            (!engine.online(d) ? " · ngoại tuyến" : "")
        );
    }

    Object answer(String h, String u, Map<String, Object> input, HttpSession session) {
        String text = str(input, "message");
        check(!text.isEmpty() && text.length() <= 300, 422, "Tin nhắn 1–300 ký tự");
        synchronized (session.getId().intern()) {
            Context c = (Context) session.getAttribute("conversation");
            if (
                c == null ||
                !h.equals(c.home) ||
                !str(input, "sessionId").equals(c.scope) ||
                System.currentTimeMillis() - c.used > 300000
            ) c = new Context();
            c.home = h;
            c.scope = str(input, "sessionId");
            session.setAttribute("conversation", c);
            var result = resolve(h, u, c, input, text);
            s.db.update(
                "insert into chats(home,actor,session_id,message,answer,command) values(?,?,?,?,?,?)",
                h,
                u,
                str(input, "sessionId"),
                text,
                result.get("answer"),
                result.get("commandId")
            );
            return result;
        }
    }

    Map<String, Object> reply(String message) {
        return Map.of("answer", message);
    }

    Map<String, Object> resolve(String h, String u, Context c, Map<String, Object> input, String text) {
        String t = norm(text);
        if (t.startsWith("giai thich") || t.startsWith("tai sao")) {
            String cid = str(input, "commandId");
            if (cid.isBlank()) cid = c.lastCommand;
            if (cid == null) return reply("Hãy chọn lệnh cần giải thích trong lịch sử.");
            var cmd = s.one("select * from commands where id=? and home=?", cid, h);
            var late = s.rows("select at from events where command=? and kind='LATE_ACK' limit 1", cid);
            return Map.of(
                "answer",
                describe(s.device(h, str(cmd, "device"))) +
                    ". Lệnh " +
                    cid +
                    " · " +
                    cmd.get("status") +
                    ("TIMED_OUT".equals(cmd.get("status"))
                        ? " · Không có ACK hợp lệ trong 5 giây. Chưa thể kết luận nguyên nhân."
                        : "") +
                    (late.isEmpty() ? "" : " ACK đến muộn lúc " + late.getFirst().get("at")),
                "reference",
                cid
            );
        }
        if (t.contains("tu dong hoa")) return reply(
            t.startsWith("bat") || t.startsWith("tat")
                ? "Hãy mở mục Tự động hóa để thay đổi."
                : "Công tắc tổng " +
                  (flag(
                          s.one("select automation_enabled from homes where id=?", h),
                          "automation_enabled",
                          false
                      )
                      ? "đang bật"
                      : "đang tắt")
        );
        if (
            t.matches(
                ".*\\b(dung bat|dung tat|dung mo|khong bat|khong tat|khoi|bo qua|va|roi|sau do|neu|huy)\\b.*"
            ) ||
            t.contains("nhà khác") ||
            t.startsWith("dung ") ||
            t.contains("nha khac")
        ) {
            c.ids = List.of();
            return reply("Không gửi lệnh. Mỗi lượt chỉ hỗ trợ một yêu cầu rõ ràng.");
        }
        var all = s.rows(
            "select id,name,room,kind,aliases from devices where home=? and enabled order by slot,id",
            h
        );
        var candidates = new ArrayList<Map<String, Object>>();
        String verb = "read";
        Integer level = null;
        if (!c.ids.isEmpty()) {
            for (var d : all)
                if (
                    c.ids.contains(d.get("id")) &&
                    (norm(str(d, "room")).equals(t) || norm(str(d, "name")).equals(t))
                ) candidates.add(d);
            if (!candidates.isEmpty()) {
                verb = c.verb;
                level = c.level;
            }
            c.ids = List.of();
        }
        if (candidates.isEmpty()) {
            if (flag(input, "ai", false)) {
                if (!available()) return reply(
                    "Mô hình chưa được cấu hình. Dùng chế độ bộ luật hoặc điều khiển tay."
                );
                int max = Integer.parseInt(System.getenv().getOrDefault("AI_DAILY_LIMIT", "500"));
                var used = s.one(
                    "select count(*) as total from audit where action='AI_CALL' and at>=current_date"
                );
                check(((Number) used.get("total")).longValue() < max, 429, "Hết hạn mức AI trong ngày");
                s.audit(h, u, "AI_CALL", Map.of("model", System.getenv().getOrDefault("AI_MODEL", "local")));
                String proposal = model(text, all);
                if (proposal == null) return reply("Mô hình không phản hồi. Không gửi lệnh.");
                String normalized = norm(proposal);
                if (
                    !t.matches(".*\\b(bat|mo|tat|dong|chinh|dat|muc)\\b.*") &&
                    normalized.matches("^(bat|tat|mo|chinh|dong|dat) .*")
                ) return reply("Hãy xác nhận rõ thao tác.");
                t = normalized;
            }
            t = t
                .replaceFirst("^(bat|mo|tat) (gium minh |giup minh )?(cai )?", "$1 ")
                .replaceFirst(" (di|len|voi)$", "");
            var prefix = Pattern.compile("^(bat|mo|tat|dong|chinh|dat|xem) ").matcher(t);
            if (prefix.find()) {
                verb = switch (prefix.group(1)) {
                    case "tat", "dong" -> "off";
                    case "xem" -> "read";
                    case "chinh", "dat" -> "set";
                    default -> "on";
                };
                t = t.substring(prefix.end());
            }
            t = t
                .replaceFirst(" (dang )?(bao nhieu do|bao nhieu|the nao|co bat khong)$", "")
                .replaceFirst("^(am luong|do sang) ", "");
            var amount = Pattern.compile(" (?:muc |ve )?(\\d{1,3}|mot|hai|ba)\\s*(?:%|do|°c)?$").matcher(t);
            if (amount.find()) {
                level = switch (amount.group(1)) {
                    case "mot" -> 1;
                    case "hai" -> 2;
                    case "ba" -> 3;
                    default -> Integer.valueOf(amount.group(1));
                };
                t = t.substring(0, amount.start());
                verb = "set";
            }
            if (verb.equals("set") && level == null) return reply("Bạn muốn chỉnh đến mức nào?");
            if (t.equals("no") && c.last == null) return reply("Bạn muốn chọn thiết bị nào?");
            for (var d : all)
                if (t.equals("no") ? d.get("id").equals(c.last) : matches(d, t)) candidates.add(d);
        }
        if (candidates.isEmpty()) return reply("Mình chưa xác định được thiết bị. Hãy nêu tên và phòng.");
        c.used = System.currentTimeMillis();
        if (candidates.size() > 1) {
            c.ids = candidates
                .stream()
                .map(d -> str(d, "id"))
                .toList();
            c.last = null;
            c.level = level;
            c.verb = verb;
            var choices = candidates
                .stream()
                .map(d -> str(d, "room"))
                .distinct()
                .toList();
            if (choices.size() == 1) choices = candidates
                .stream()
                .map(d -> str(d, "name"))
                .toList();
            return Map.of("answer", "Bạn muốn chọn " + String.join(", ", choices) + "?", "choices", choices);
        }
        String device = str(candidates.getFirst(), "id");
        var d = s.device(h, device);
        c.last = device;
        if (verb.equals("read")) return reply(describe(d));
        boolean power = !verb.equals("off");
        String kind = str(d, "kind");
        if (level != null) {
            check(defaultLevel(kind) > 0, 422, "Thiết bị không hỗ trợ chỉnh mức");
            if (level == 0 && Set.of("fan", "dim").contains(kind)) {
                power = false;
                level = null;
            }
        }
        var args = Map.<String, Object>of("power", power, "level", level == null ? d.get("level") : level);
        String cid = engine.command(
            h,
            device,
            u,
            str(input, "requestKey").isBlank() ? id() : str(input, "requestKey"),
            "CHAT",
            args
        );
        c.lastCommand = cid;
        return Map.of(
            "answer",
            d.get("name") + " · " + d.get("room") + " — đang chờ xác nhận",
            "commandId",
            cid
        );
    }
}
