package vn.smartnest;

import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class App {

    public static void main(String[] args) throws Exception {
        if (Boolean.parseBoolean(System.getenv("SIMULATOR"))) new Simulator().start();
        else SpringApplication.run(App.class, args);
    }
}
