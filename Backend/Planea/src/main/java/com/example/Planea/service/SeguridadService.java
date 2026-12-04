// ABOUTME: Obtiene el usuario autenticado a partir del JWT de la petición actual
// ABOUTME: y verifica que sea dueño del recurso o administrador antes de modificarlo.
package com.example.Planea.service;

import com.example.Planea.exception.AccesoDenegadoException;
import com.example.Planea.model.Usuario;
import com.example.Planea.repository.UsuarioRepository;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class SeguridadService {

    private final UsuarioRepository usuarioRepository;

    public SeguridadService(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    // Usuario dueño del token (el "sub" del JWT es su correo)
    public Usuario usuarioActual() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            throw new AccesoDenegadoException("Debes iniciar sesión.");
        }
        return usuarioRepository.findByCorreoIgnoreCase(auth.getName())
                .orElseThrow(() -> new AccesoDenegadoException("Tu sesión ya no es válida. Inicia sesión de nuevo."));
    }

    public boolean esAdmin(Usuario usuario) {
        return UsuarioService.ROL_ADMIN.equals(usuario.getRol());
    }

    // Permite la acción si el usuario actual es el dueño (duenoId) o es administrador
    public Usuario verificarDuenoOAdmin(Long duenoId, String mensaje) {
        Usuario actual = usuarioActual();
        if (!esAdmin(actual) && (duenoId == null || !actual.getId().equals(duenoId))) {
            throw new AccesoDenegadoException(mensaje);
        }
        return actual;
    }

    // Permite la acción solo si el usuario actual es el dueño
    public Usuario verificarDueno(Long duenoId, String mensaje) {
        Usuario actual = usuarioActual();
        if (duenoId == null || !actual.getId().equals(duenoId)) {
            throw new AccesoDenegadoException(mensaje);
        }
        return actual;
    }
}
