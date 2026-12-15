package vn.smartnest;

import static vn.smartnest.Json.*;

import jakarta.servlet.http.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.springframework.context.annotation.Configuration;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.*;
import org.springframework.web.servlet.config.annotation.*;
import org.springframework.web.socket.*;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.socket.server.support.HttpSessionHandshakeInterceptor;

@Configuration
@EnableWebSocket
class Access extends TextWebSocketHandler implements WebMvcConfigurer, WebSocketConfigurer, HandlerInterceptor {

    final Store store;
    final Set<WebSocketSession> sockets = ConcurrentHashMap.newKeySet();
    final Map<String, ArrayDeque<Long>> requests = new ConcurrentHashMap<>();

    Access(Store store) {
        this.store = store;
    }

    static String user(HttpSession session) {
        return (String) session.getAttribute("user");
    }

    static String csrf(HttpSession session) {
        if (session.getAttribute("csrf") == null) session.setAttribute("csrf", id());
        return (String) session.getAttribute("csrf");
    }

    synchronized void limit(String key, int max) {
        var queue = requests.computeIfAbsent(key, k -> new ArrayDeque<>());
        long now = System.currentTimeMillis();
        while (!queue.isEmpty() && queue.getFirst() < now - 60000) queue.removeFirst();
        check(queue.size() < max, 429, "Vui lòng thử lại sau một phút");
        queue.add(now);
    }

    public void addInterceptors(InterceptorRegistry r) {
        r.addInterceptor(this).addPathPatterns("/api/v1/**");
    }

    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        var session = req.getSession();
        String path = req.getRequestURI();
        res.setHeader("Cache-Control", "no-store");
        if (!req.getMethod().equals("GET")) check(
            csrf(session).equals(req.getHeader("X-CSRF-Token")),
            403,
            "CSRF không hợp lệ"
        );
        if (path.equals("/api/v1/auth/login")) {
            limit("login:" + req.getRemoteAddr(), 40);
            return true;
        }
        if (path.equals("/api/v1/csrf")) return true;
        String actor = user(session);
        check(actor != null, 401, "Cần đăng nhập");
        if (path.contains("/chat/")) limit("chat:" + actor, 40);
        if (path.endsWith("/commands") && req.getMethod().equals("POST")) limit("commands:" + actor, 120);
        return true;
    }

    public void registerWebSocketHandlers(WebSocketHandlerRegistry r) {
        r
            .addHandler(this, "/ws")
            .addInterceptors(new HttpSessionHandshakeInterceptor(List.of("user", "sessionRef")));
    }

    public void afterConnectionEstablished(WebSocketSession s) throws IOException {
        if (s.getAttributes().get("user") == null) s.close(CloseStatus.POLICY_VIOLATION);
        else sockets.add(s);
    }

    public void afterConnectionClosed(WebSocketSession s, CloseStatus status) {
        sockets.remove(s);
    }

    // Only invalidate cached data. The REST read always checks membership again.
    void push(String home, String type) {
        if (sockets.isEmpty()) return;
        var members = store.db.queryForList("select email from home_members where home=?", String.class, home);
        for (var s : sockets)
            try {
                var session = (HttpSession) s.getAttributes().get("sessionRef");
                if (!members.contains(user(session)) || !s.isOpen()) continue;
                synchronized (s) {
                    s.sendMessage(new TextMessage(json(Map.of("home", home, "type", type))));
                }
            } catch (Exception ex) {
                sockets.remove(s);
                try {
                    s.close();
                } catch (IOException ignored) {}
            }
    }
}

@RestControllerAdvice
class Errors {

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> handle(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(
            Map.of("message", String.valueOf(e.getReason()), "code", e.getStatusCode().value(), "traceId", id())
        );
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<?> conflict() {
        return handle(
            new ResponseStatusException(
                org.springframework.http.HttpStatus.CONFLICT,
                "Trùng dữ liệu hoặc liên kết không hợp lệ"
            )
        );
    }
}
