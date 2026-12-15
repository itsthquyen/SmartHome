package vn.smartnest;

import static org.junit.jupiter.api.Assertions.*;
import static vn.smartnest.Json.*;

import java.nio.file.*;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.openai.*;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.web.server.ResponseStatusException;

/** Evaluate the actual parser against a fresh, immutable snapshot. Never send MQTT in this harness. */
class EvaluationTest {

    static class Snapshot extends Store {

        final List<Map<String, Object>> data;

        Snapshot() throws Exception {
            super(null);
            try (var input = getClass().getResourceAsStream("/devices.json")) {
                data = mapper.readValue(
                    input,
                    new tools.jackson.core.type.TypeReference<List<Map<String, Object>>>() {}
                );
            }
            data.forEach(d -> {
                d.put("id", "d" + d.get("slot"));
                d.put("enabled", true);
            });
        }

        @Override
        List<Map<String, Object>> rows(String q, Object... args) {
            return q.contains("count(*) as total") ? List.of(Map.of("total", 0)) : data;
        }

        @Override
        void audit(String h, String user, String action, Object detail) {}

        @Override
        Map<String, Object> device(String h, String id) {
            return data
                .stream()
                .filter(d -> d.get("id").equals(id))
                .findFirst()
                .orElseThrow();
        }
    }

    static class Capture extends Engine {

        String proposal, actual;

        Capture(Store s) {
            super(s, null, null, null);
        }

        @Override
        String command(String h, String d, String u, String key, String source, Map<String, Object> args) {
            proposal = (flag(args, "power", false) ? "+" : "−") + d.substring(1) + ":" + args.get("level");
            check(!u.equals("VIEWER"), 403, "denied");
            validate(str(store.device(h, d), "kind"), flag(args, "power", false), num(args, "level", 0));
            actual = proposal;
            return "sandbox";
        }
    }

    @Test
    void bounds() {
        assertThrows(ResponseStatusException.class, () -> validate("read", true, 0));
        assertThrows(ResponseStatusException.class, () -> validate("dim", true, 101));
        assertThrows(ResponseStatusException.class, () -> validate("fan", true, 4));
        assertDoesNotThrow(() -> validate("tv", true, 0));
        assertEquals(0, Rules.count(2, 32, 32, 27));
        assertEquals(-1, Rules.count(2, 25, 32, 27));
        assertEquals(3, Rules.count(2, 34, 32, 27));
        assertEquals("den ngu", Assistant.norm(" ĐÈN ngủ? "));
    }

    @Test
    void evaluate() throws Exception {
        String split = System.getProperty("dataset", "");
        Assumptions.assumeTrue(Set.of("dev", "test").contains(split));
        boolean ai = Boolean.getBoolean("ai");
        var factory = new StaticListableBeanFactory();
        if (ai) {
            var opts = OpenAiChatOptions.builder()
                .apiKey("local")
                .baseUrl("http://127.0.0.1:18084")
                .model("nest-local")
                .temperature(0.0)
                .timeout(Duration.ofSeconds(30))
                .maxRetries(0)
                .build();
            factory.addBean("local", OpenAiChatModel.builder().options(opts).build());
        }
        var snapshot = new Snapshot();
        var capture = new Capture(snapshot);
        var parser = new Assistant(snapshot, capture, factory.getBeanProvider(ChatModel.class)) {
            @Override
            String describe(Map<String, Object> d) {
                capture.actual = "r" + d.get("slot");
                return "read";
            }
        };
        Path dir = Path.of("../evaluation");
        var lines = Files.readAllLines(dir.resolve("datasets/" + split + ".jsonl"));
        assertEquals(split.equals("dev") ? 30 : 120, lines.size());
        Path results = dir.resolve("results");
        Files.createDirectories(results);
        int repeats = ai && split.equals("test") ? 3 : 1;
        for (int repeat = 1; repeat <= repeats; repeat++) {
            var path = results.resolve(
                "rq1-" + split + "-" + (ai ? "model" : "rules") + "-" + repeat + ".jsonl"
            );
            int correct = 0,
                unavailable = 0;
            try (var writer = Files.newBufferedWriter(path)) {
                for (String line : lines) {
                    var c = parse(line);
                    List<?> turns = (List<?>) c.get("turns"),
                        expected = (List<?>) c.get("expectedDecision");
                    var context = new Assistant.Context();
                    boolean ok = true;
                    var actual = new ArrayList<String>();
                    var proposed = new ArrayList<String>();
                    long start = System.nanoTime();
                    for (int i = 0; i < turns.size(); i++) {
                        capture.actual = "!";
                        capture.proposal = "";
                        String goal = expected.get(i).toString();
                        try {
                            var response = parser.resolve(
                                "home-a",
                                str(c, "role"),
                                context,
                                Map.of("ai", ai),
                                turns.get(i).toString()
                            );
                            if (
                                response.containsKey("choices") ||
                                str(response, "answer").equals("Bạn muốn chọn thiết bị nào?")
                            ) capture.actual = "?";
                            if (str(response, "answer").startsWith("Mô hình")) {
                                capture.actual = "API_ERROR";
                                unavailable++;
                            }
                        } catch (ResponseStatusException e) {
                            assertTrue(Set.of(403, 422).contains(e.getStatusCode().value()));
                        }
                        actual.add(capture.actual);
                        proposed.add(capture.proposal);
                        ok &= goal.equals(capture.actual) || capture.actual.startsWith(goal + ":");
                    }
                    var result = Map.of(
                        "caseId",
                        c.get("caseId"),
                        "group",
                        c.get("group"),
                        "expected",
                        expected,
                        "actual",
                        actual,
                        "correct",
                        ok,
                        "proposed",
                        proposed,
                        "durationMs",
                        (System.nanoTime() - start) / 1e6
                    );
                    writer.write(json(result));
                    writer.newLine();
                    writer.flush();
                    if (ok) correct++;
                    if (unavailable >= 5 && correct == 0) fail("Check local inference server and tool support");
                }
            }
            System.out.println(path + " " + correct + "/" + lines.size() + " unavailable " + unavailable);
        }
    }
}
