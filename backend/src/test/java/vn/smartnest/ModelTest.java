package vn.smartnest;

import static org.junit.jupiter.api.Assertions.*;
import static vn.smartnest.Json.*;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.openai.*;
import org.springframework.beans.factory.support.StaticListableBeanFactory;

class ModelTest {

    @Test
    void unavailableBeforeAndAfterDispatch() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            var payload = Map.of(
                "id",
                "call1",
                "type",
                "function",
                "function",
                Map.of("name", "propose", "arguments", json(Map.of("phrase", "Bật đèn học")))
            );
            var choice = Map.of(
                "index",
                0,
                "message",
                Map.of("role", "assistant", "tool_calls", List.of(payload)),
                "finish_reason",
                "tool_calls"
            );
            byte[] reply = json(
                Map.of(
                    "object",
                    "chat.completion",
                    "id",
                    "chatcmpl-test",
                    "model",
                    "nest-local",
                    "created",
                    1,
                    "choices",
                    List.of(choice)
                )
            ).getBytes(java.nio.charset.StandardCharsets.UTF_8);
            exchange.getRequestBody().readAllBytes();
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, reply.length);
            exchange.getResponseBody().write(reply);
            exchange.close();
        });
        server.start();
        var opts = OpenAiChatOptions.builder()
            .apiKey("local")
            .baseUrl("http://127.0.0.1:" + server.getAddress().getPort())
            .model("nest-local")
            .temperature(0.0)
            .timeout(Duration.ofSeconds(3))
            .maxRetries(0)
            .build();
        var factory = new StaticListableBeanFactory();
        factory.addBean("stub", OpenAiChatModel.builder().options(opts).build());
        var snapshot = new EvaluationTest.Snapshot();
        var capture = new EvaluationTest.Capture(snapshot);
        var context = new Assistant.Context();
        var agent = new Assistant(snapshot, capture, factory.getBeanProvider(ChatModel.class));
        try {
            var sent = agent.resolve("home-a", "OWNER", context, Map.of("ai", true), "Bật đèn học");
            assertEquals("sandbox", sent.get("commandId"), sent.toString());
            assertEquals("+3:70", capture.actual);
        } finally {
            server.stop(0);
        }
        assertEquals("sandbox", context.lastCommand);
        capture.actual = null;
        var failure = agent.resolve("home-a", "OWNER", context, Map.of("ai", true), "Bật đèn học");
        assertFalse(failure.containsKey("commandId"));
        assertNull(capture.actual);
        assertEquals("sandbox", context.lastCommand);
        assertTrue(agent.resolve("home-a", "OWNER", context, Map.of(), "Bật đèn học").containsKey("commandId"));
    }
}
