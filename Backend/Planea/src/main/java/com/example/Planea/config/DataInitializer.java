package com.example.Planea.config;

import com.example.Planea.model.Usuario;
import com.example.Planea.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

@Configuration
public class DataInitializer {

    @Bean
    public CommandLineRunner prepararUsuarios(UsuarioRepository usuarioRepository, PasswordEncoder encoder,
                                              @Value("${planea.admin.correos:admin@planea.com}") String correos) {
        return args -> {
            Set<String> admins = Arrays.stream(correos.split(","))
                    .map(c -> c.trim().toLowerCase()).filter(c -> !c.isEmpty())
                    .collect(Collectors.toSet());

            for (Usuario u : usuarioRepository.findAll()) {
                boolean cambio = false;
                // 1. Contraseñas guardadas antes de usar BCrypt -> se cifran (el usuario sigue usando la misma)
                if (u.getPassword() != null && !u.getPassword().startsWith("$2")) {
                    u.setPassword(encoder.encode(u.getPassword()));
                    cambio = true;
                }
                // 2. Rol según la lista de correos administradores
                String rol = admins.contains(u.getCorreo().toLowerCase()) ? "ADMIN" : "USUARIO";
                if (!rol.equals(u.getRol())) {
                    u.setRol(rol);
                    cambio = true;
                }
                if (cambio) usuarioRepository.save(u);
            }

            // 3. Cuenta administradora por defecto (solo si no existe)
            if (usuarioRepository.findByCorreoIgnoreCase("admin@planea.com").isEmpty()) {
                usuarioRepository.save(new Usuario(null, "Admin", "Planea", "admin@planea.com",
                        encoder.encode("admin123"), "2000-01-01", "Cuenta de administración de PLANEA", "ADMIN"));
            }
        };
    }
}
