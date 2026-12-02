package ai.gridpulse.api.auth;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.test.web.client.MockRestServiceServer;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;
import static org.junit.jupiter.api.Assertions.*;

class GmailDeliveryTest {
    @Test void sendsThroughGoogle() {
        var builder=RestClient.builder();
        var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://oauth2.googleapis.com/token"))
            .andRespond(withSuccess("{\"access_token\":\"fixture\"}",MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/send"))
            .andExpect(header("Authorization","Bearer fixture"))
            .andRespond(withSuccess("{\"id\":\"sent\"}",MediaType.APPLICATION_JSON));
        var gmail=new GmailDelivery("id","secret","refresh",builder.build());
        assertTrue(gmail.ready());
        gmail.send("sender@example.org","user@example.org","Approval","Sign in");
        server.verify();
    }
    @Test void incompleteCredentialsPauseDelivery() {
        var gmail=new GmailDelivery("id","","");
        assertTrue(gmail.selected());
        assertFalse(gmail.ready());
    }
}
