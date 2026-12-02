package ai.gridpulse.api.auth;

import jakarta.mail.Message;
import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import java.io.ByteArrayOutputStream;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.mail.MailSendException;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;

@Component
class GmailDelivery {
    private final String id, secret, refresh;
    private final RestClient client;

    @org.springframework.beans.factory.annotation.Autowired
    GmailDelivery(@Value("${GMAIL_CLIENT_ID:}") String id,
                  @Value("${GMAIL_CLIENT_SECRET:}") String secret,
                  @Value("${GMAIL_REFRESH_TOKEN:}") String refresh) {
        this(id, secret, refresh, http());
    }
    GmailDelivery(String id, String secret, String refresh, RestClient client) {
        this.id=id; this.secret=secret; this.refresh=refresh; this.client=client;
    }
    private static RestClient http() {
        var factory=new JdkClientHttpRequestFactory(HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10)).followRedirects(HttpClient.Redirect.NEVER).build());
        factory.setReadTimeout(Duration.ofSeconds(15));
        return RestClient.builder().requestFactory(factory).build();
    }
    boolean selected(){return !id.isBlank() || !secret.isBlank() || !refresh.isBlank();}
    boolean ready(){return !id.isBlank() && !secret.isBlank() && !refresh.isBlank();}

    void send(String from,String to,String subject,String text) {
        try {
            var message=new MimeMessage(Session.getInstance(new Properties()));
            message.setFrom(new InternetAddress(from,true));
            message.setRecipient(Message.RecipientType.TO,new InternetAddress(to,true));
            message.setSubject(subject,"UTF-8");
            message.setText(text,"UTF-8");
            var bytes=new ByteArrayOutputStream();
            message.writeTo(bytes);
            var form=new LinkedMultiValueMap<String,String>();
            form.add("grant_type","refresh_token");
            form.add("client_id",id);
            form.add("client_secret",secret);
            form.add("refresh_token",refresh);
            var token=client.post().uri("https://oauth2.googleapis.com/token")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form)
                .retrieve().toEntity(Map.class);
            if (!token.getStatusCode().is2xxSuccessful() || token.getBody()==null ||
                !(token.getBody().get("access_token") instanceof String access) || access.isBlank())
                throw new IllegalStateException();
            var result=client.post().uri("https://gmail.googleapis.com/gmail/v1/users/me/messages/send")
                .headers(h->h.setBearerAuth(access))
                .body(Map.of("raw",Base64.getUrlEncoder().withoutPadding().encodeToString(bytes.toByteArray())))
                .retrieve().toEntity(Map.class);
            if (!result.getStatusCode().is2xxSuccessful() || result.getBody()==null ||
                !(result.getBody().get("id") instanceof String sent) || sent.isBlank())
                throw new IllegalStateException();
        } catch(Exception error) {
            // Provider response bodies may contain private details.
            throw new MailSendException("Gmail delivery was not confirmed");
        }
    }
}
