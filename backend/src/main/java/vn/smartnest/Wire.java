package vn.smartnest;

import static vn.smartnest.Json.*;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.function.*;
import org.eclipse.paho.client.mqttv3.*;
import org.eclipse.paho.client.mqttv3.persist.MemoryPersistence;

final class Wire implements MqttCallbackExtended {

    final MqttClient client;
    final String user;
    final String[] topics;
    final Runnable ready;
    final BiConsumer<String, String> receive;
    final ExecutorService queue = Executors.newSingleThreadExecutor();

    Wire(String user, String[] topics, Runnable ready, BiConsumer<String, String> receive) throws Exception {
        this.user = user;
        this.topics = topics;
        this.ready = ready;
        this.receive = receive;
        client = new MqttClient(
            System.getenv().getOrDefault("MQTT_URL", "tcp://broker:1883"),
            "nest-" + user,
            new MemoryPersistence()
        );
        client.setTimeToWait(4000);
        client.setCallback(this);
    }

    void start() {
        Thread.startVirtualThread(() -> {
            var opt = new MqttConnectOptions();
            opt.setUserName(user);
            opt.setPassword(System.getenv("MQTT_PASSWORD").toCharArray());
            opt.setAutomaticReconnect(true);
            opt.setCleanSession(true);
            opt.setKeepAliveInterval(8);
            opt.setConnectionTimeout(4);
            if (user.equals("simulator")) opt.setWill("smartnest/lab/online", "false".getBytes(), 1, true);
            while (!client.isConnected()) try {
                client.connect(opt);
                break;
            } catch (Exception e) {
                System.err.println("Waiting for MQTT: " + e.getMessage());
                try {
                    Thread.sleep(2000);
                } catch (InterruptedException stop) {
                    return;
                }
            }
        });
    }

    void send(String topic, Object payload, int qos, boolean retain) {
        try {
            client.publish(topic, json(payload).getBytes(StandardCharsets.UTF_8), qos, retain);
        } catch (MqttException e) {
            throw new IllegalStateException("MQTT unavailable", e);
        }
    }

    public void connectComplete(boolean reconnect, String url) {
        queue.execute(() -> {
            try {
                for (String topic : topics) client.subscribe(topic, 1);
                ready.run();
            } catch (Exception e) {
                e.printStackTrace();
            }
        });
    }

    public void messageArrived(String topic, MqttMessage msg) {
        String s = new String(msg.getPayload(), StandardCharsets.UTF_8);
        if (
            msg.isRetained() &&
            (topic.endsWith("/cmd") || topic.endsWith("/ack") || topic.endsWith("/telemetry"))
        ) return;
        queue.execute(() -> {
            try {
                receive.accept(topic, s);
            } catch (Exception e) {
                System.err.println("Rejected " + topic + ": " + e.getMessage());
            }
        });
    }

    public void connectionLost(Throwable reason) {
        System.err.println("MQTT disconnected");
    }

    public void deliveryComplete(IMqttDeliveryToken token) {}
}
