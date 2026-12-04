
package com.example.Planea.controller;

import com.example.Planea.model.Usuario;
import com.example.Planea.repository.UsuarioRepository;
import com.example.Planea.service.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public record LoginRequest(String correo, String password) {}

    // usuario: datos públicos (la contraseña nunca se envía)
    public record LoginResponse(String token, String tipo, long expiraEnMinutos, List<String> roles, Usuario usuario) {}

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UsuarioRepository usuarioRepository;

    public AuthController(AuthenticationManager authenticationManager, JwtService jwtService,
                          UsuarioRepository usuarioRepository) {
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.usuarioRepository = usuarioRepository;
    }

    //POST /api/auth/login   { "correo": "...", "password": "..." }
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        try {
            String correo = request.correo() == null ? "" : request.correo().trim().toLowerCase();
            Authentication auth = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(correo, request.password()));
            // Solo los ROLE_*: Spring Security 7 agrega también "FACTOR_PASSWORD", que no debe ir en el token
            List<String> roles = auth.getAuthorities().stream()
                    .map(GrantedAuthority::getAuthority)
                    .filter(a -> a.startsWith("ROLE_"))
                    .toList();
            Usuario usuario = usuarioRepository.findByCorreoIgnoreCase(auth.getName()).orElseThrow();
            String token = jwtService.generarToken(usuario.getCorreo(), usuario.getId(), roles);
            return ResponseEntity.ok(new LoginResponse(token, "Bearer", jwtService.getExpiracionMinutos(), roles, usuario));
        } catch (AuthenticationException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("estado", 401, "mensaje", "Correo o contraseña incorrectos."));
        }
    }
}
