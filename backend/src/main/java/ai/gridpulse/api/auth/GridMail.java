package ai.gridpulse.api.auth;

import java.net.URI;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Component;

@Component
class GridMail {
    private final JavaMailSenderImpl sender = new JavaMailSenderImpl();
    private final String from;
    private final URI frontend;
    GridMail(
            @Value("${SMTP_HOST:}") String host, @Value("${SMTP_PORT:587}") int port,
            @Value("${SMTP_USERNAME:}") String username, @Value("${SMTP_PASSWORD:}") String password,
            @Value("${SMTP_FROM:}") String from, @Value("${GRIDPULSE_WEB_URL:http://127.0.0.1:5173/}") URI frontend) {
        this.from=from;
        this.frontend=frontend;
        sender.setHost(host);
        sender.setPort(port);
        sender.setUsername(username);
        sender.setPassword(password);
        var props=sender.getJavaMailProperties();
        props.setProperty("mail.smtp.auth","true");
        props.setProperty("mail.smtp.ssl.checkserveridentity","true");
        if(port==465) props.setProperty("mail.smtp.ssl.enable","true");
        else {
            props.setProperty("mail.smtp.starttls.enable","true");
            props.setProperty("mail.smtp.starttls.required","true");
        }
        for(String timeout : List.of("connectiontimeout","timeout","writetimeout"))
            props.setProperty("mail.smtp."+timeout,"10000");
    }


    boolean configured() {
        boolean local="127.0.0.1".equals(frontend.getHost()) || "localhost".equals(frontend.getHost());
        return !(sender.getHost().isBlank() || sender.getUsername().isBlank() || sender.getPassword().isBlank()
            || from.isBlank() || frontend.getHost()==null || frontend.getUserInfo()!=null
            || !("https".equals(frontend.getScheme()) || (local && "http".equals(frontend.getScheme()))));
    }

    URI link(String route) { return frontend.resolve("#"+route); }

    void send(String address, String subject, String text) {
        var message=new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(address);
        message.setSubject(subject);
        message.setText(text);
        sender.send(message);
    }
}
