// ABOUTME: Tests de integración del login JWT y de las reglas de acceso por rol (USUARIO / ADMIN) en PLANEA.
// ABOUTME: Usan H2 en memoria (no tocan PostgreSQL) y la cuenta admin que crea DataInitializer.
package com.example.Planea;

import com.jayway.jsonpath.JsonPath;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:planeatest;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password="
})
@AutoConfigureMockMvc
class AuthJwtTests {

    private static final String ADMIN = "admin@planea.com";
    private static final String ADMIN_PASS = "admin123";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtEncoder jwtEncoder; // el mismo que firma los tokens reales

    @Autowired
    private JwtDecoder jwtDecoder; // el mismo que valida los tokens reales

    // ---------- LOGIN ----------

    @Test
    void loginCorrectoDevuelveTokenYUsuarioSinPassword() throws Exception {
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(ADMIN, ADMIN_PASS)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tipo").value("Bearer"))
                .andExpect(jsonPath("$.roles[0]").value("ROLE_ADMIN"))
                .andExpect(jsonPath("$.usuario.correo").value(ADMIN))
                .andExpect(jsonPath("$.usuario.rol").value("ADMIN"))
                .andExpect(jsonPath("$.usuario.password").doesNotExist());
    }

    @Test
    void tokenTraeCorreoYSoloElRol() throws Exception {
        String token = bearer(ADMIN, ADMIN_PASS).substring("Bearer ".length());
        Jwt jwt = jwtDecoder.decode(token);
        assertEquals(ADMIN, jwt.getSubject());
        assertEquals(List.of("ROLE_ADMIN"), jwt.getClaimAsStringList("roles"));
    }

    @Test
    void loginConPasswordIncorrectoDa401() throws Exception {
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(ADMIN, "mala")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensaje").value("Correo o contraseña incorrectos."));
    }

    @Test
    void registroEsPublicoYPermiteIniciarSesion() throws Exception {
        String correo = registrar();
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(correo, "clave123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roles[0]").value("ROLE_USUARIO"));
    }

    // ---------- ACCESO PÚBLICO / PROTEGIDO ----------

    @Test
    void visitantePuedeVerPlanesYCategorias() throws Exception {
        mockMvc.perform(get("/api/planes")).andExpect(status().isOk());
        mockMvc.perform(get("/api/categorias")).andExpect(status().isOk());
    }

    @Test
    void sinTokenNoSePuedeCrearPlanNiVerInscripciones() throws Exception {
        mockMvc.perform(post("/api/planes").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/inscripciones")).andExpect(status().isUnauthorized());
    }

    // ---------- ROLES ----------

    @Test
    void usuarioNoPuedeListarCuentasPeroAdminSi() throws Exception {
        String usuario = bearer(registrar(), "clave123");
        mockMvc.perform(get("/api/usuarios").header(HttpHeaders.AUTHORIZATION, usuario))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/usuarios").header(HttpHeaders.AUTHORIZATION, bearer(ADMIN, ADMIN_PASS)))
                .andExpect(status().isOk());
    }

    @Test
    void soloAdminGestionaCategorias() throws Exception {
        String usuario = bearer(registrar(), "clave123");
        mockMvc.perform(post("/api/categorias").header(HttpHeaders.AUTHORIZATION, usuario)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"nombre\":\"Arte\"}"))
                .andExpect(status().isForbidden());
        crearCategoria(); // con token de admin -> 201
    }

    // ---------- DUEÑO DEL RECURSO ----------

    @Test
    void elCreadorEsElDelTokenYOtroUsuarioNoPuedeEditarNiBorrar() throws Exception {
        String dueno = bearer(registrar(), "clave123");
        String otro = bearer(registrar(), "clave123");
        long categoria = crearCategoria();

        // Aunque el JSON diga creador id 999, el backend usa el usuario del token
        String body = mockMvc.perform(post("/api/planes").header(HttpHeaders.AUTHORIZATION, dueno)
                        .contentType(MediaType.APPLICATION_JSON).content(planJson(categoria, ",\"creador\":{\"id\":999}")))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        Number planId = JsonPath.read(body, "$.id");

        mockMvc.perform(put("/api/planes/" + planId).header(HttpHeaders.AUTHORIZATION, otro)
                        .contentType(MediaType.APPLICATION_JSON).content(planJson(categoria, "")))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/planes/" + planId).header(HttpHeaders.AUTHORIZATION, otro))
                .andExpect(status().isForbidden());

        // El dueño no puede inscribirse a su propio plan, pero otro usuario sí
        mockMvc.perform(post("/api/inscripciones").header(HttpHeaders.AUTHORIZATION, dueno)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"plan\":{\"id\":" + planId + "}}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/inscripciones").header(HttpHeaders.AUTHORIZATION, otro)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"plan\":{\"id\":" + planId + "}}"))
                .andExpect(status().isCreated());

        // El administrador puede eliminarlo (moderación), con sus inscripciones
        mockMvc.perform(delete("/api/planes/" + planId).header(HttpHeaders.AUTHORIZATION, bearer(ADMIN, ADMIN_PASS)))
                .andExpect(status().isNoContent());
    }

    // ---------- TOKENS INVÁLIDOS ----------

    @Test
    void tokenBasuraDa401() throws Exception {
        mockMvc.perform(get("/api/inscripciones").header(HttpHeaders.AUTHORIZATION, "Bearer esto.no.esjwt"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenFirmadoConOtraClaveDa401() throws Exception {
        JwtEncoder otroEncoder = new NimbusJwtEncoder(new ImmutableSecret<>(
                new SecretKeySpec("otra-clave-distinta-de-32-caracteres-o-mas!".getBytes(StandardCharsets.UTF_8), "HmacSHA256")));
        String token = crearToken(otroEncoder, Instant.now().plus(1, ChronoUnit.HOURS));
        mockMvc.perform(get("/api/inscripciones").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE, containsString("invalid_token")));
    }

    @Test
    void tokenExpiradoDa401() throws Exception {
        String token = crearToken(jwtEncoder, Instant.now().minus(1, ChronoUnit.HOURS));
        mockMvc.perform(get("/api/inscripciones").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE, containsString("expired")));
    }

    // ---------- CORS (front en Live Server :5500) ----------

    @Test
    void preflightCorsDelLoginEsPermitido() throws Exception {
        mockMvc.perform(options("/api/auth/login")
                        .header(HttpHeaders.ORIGIN, "http://127.0.0.1:5500")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type,authorization"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://127.0.0.1:5500"));
    }

    // ---------- helpers ----------

    private String loginJson(String correo, String password) {
        return "{\"correo\":\"%s\",\"password\":\"%s\"}".formatted(correo, password);
    }

    // Registra un usuario nuevo (endpoint público) y devuelve su correo
    private String registrar() throws Exception {
        String correo = "user" + UUID.randomUUID().toString().substring(0, 8) + "@test.com";
        mockMvc.perform(post("/api/usuarios").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Ana\",\"apellido\":\"Prueba\",\"correo\":\"%s\",\"password\":\"clave123\",\"fechaNacimiento\":\"2000-01-01\"}"
                                .formatted(correo)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.password").doesNotExist());
        return correo;
    }

    private long crearCategoria() throws Exception {
        String nombre = "Cat" + UUID.randomUUID().toString().substring(0, 8);
        String body = mockMvc.perform(post("/api/categorias").header(HttpHeaders.AUTHORIZATION, bearer(ADMIN, ADMIN_PASS))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"nombre\":\"" + nombre + "\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private String planJson(long categoriaId, String extra) {
        String fecha = LocalDate.now().plusDays(10).toString();
        return ("{\"nombre\":\"Tarde de juegos\",\"descripcion\":\"Juegos de mesa con amigos\",\"lugar\":\"Lima\","
                + "\"presupuesto\":10,\"fecha\":\"%s\",\"hora\":\"18:00\",\"cupos\":5,\"tipo\":\"publico\","
                + "\"categoria\":{\"id\":%d}%s}").formatted(fecha, categoriaId, extra);
    }

    // Hace login real contra /api/auth/login y devuelve "Bearer <token>"
    private String bearer(String correo, String password) throws Exception {
        String body = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(correo, password)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(body, "$.token");
    }

    private String crearToken(JwtEncoder encoder, Instant expira) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(ADMIN)
                .issuedAt(expira.minus(2, ChronoUnit.HOURS))
                .expiresAt(expira)
                .claim("roles", List.of("ROLE_ADMIN"))
                .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }
}
