package com.example.Planea.service;

import com.example.Planea.exception.ConflictoException;
import com.example.Planea.exception.RecursoNoEncontradoException;
import com.example.Planea.exception.ReglaNegocioException;
import com.example.Planea.model.Plan;
import com.example.Planea.model.Usuario;
import com.example.Planea.repository.FavoritoRepository;
import com.example.Planea.repository.InscripcionRepository;
import com.example.Planea.repository.PlanRepository;
import com.example.Planea.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/*
 * Capa Service: Aquí va la lógica de negocio.
 * El Service usa el Repository; el Repository es
 * quien habla con la BD.
 * Aquí realizaremos las Operaciones CRUD
 * (El login lo hace Spring Security en AuthController.)
 */

@Service
public class UsuarioService {

    public static final String ROL_ADMIN = "ADMIN";
    public static final String ROL_USUARIO = "USUARIO";
    private static final String SOLO_LETRAS = "^[A-Za-zÁÉÍÓÚáéíóúÑñÜü]+(?:[ '-][A-Za-zÁÉÍÓÚáéíóúÑñÜü]+)*$";

    private final UsuarioRepository usuarioRepository;
    private final PlanRepository planRepository;
    private final InscripcionRepository inscripcionRepository;
    private final FavoritoRepository favoritoRepository;
    private final PlanService planService;
    private final PasswordEncoder passwordEncoder;
    private final SeguridadService seguridadService;
    private final Set<String> correosAdmin;

    // Inyección de dependencias por constructor
    public UsuarioService(UsuarioRepository usuarioRepository,
                          PlanRepository planRepository,
                          InscripcionRepository inscripcionRepository,
                          FavoritoRepository favoritoRepository,
                          PlanService planService,
                          PasswordEncoder passwordEncoder,
                          SeguridadService seguridadService,
                          @Value("${planea.admin.correos:admin@planea.com}") String correosAdmin) {
        this.usuarioRepository = usuarioRepository;
        this.planRepository = planRepository;
        this.inscripcionRepository = inscripcionRepository;
        this.favoritoRepository = favoritoRepository;
        this.planService = planService;
        this.passwordEncoder = passwordEncoder;
        this.seguridadService = seguridadService;
        this.correosAdmin = Arrays.stream(correosAdmin.split(","))
                .map(c -> c.trim().toLowerCase())
                .filter(c -> !c.isEmpty())
                .collect(Collectors.toSet());
    }

    // CREATE: registrar un usuario nuevo (público). Contraseña cifrada y rol asignado por el backend.
    @Transactional
    public Usuario crear(Usuario usuario) {
        validarDatos(usuario);
        String correo = usuario.getCorreo().trim().toLowerCase();
        if (usuarioRepository.existsByCorreoIgnoreCase(correo)) {
            throw new ConflictoException("Ya existe una cuenta con ese correo.");
        }
        String password = usuario.getPassword() == null ? "" : usuario.getPassword();
        if (password.length() < 6) {
            throw new ReglaNegocioException("La contraseña debe tener al menos 6 caracteres.");
        }
        usuario.setId(null);
        usuario.setCorreo(correo);
        usuario.setNombre(usuario.getNombre().trim());
        usuario.setApellido(usuario.getApellido().trim());
        usuario.setPassword(passwordEncoder.encode(password));
        usuario.setRol(rolPara(correo));
        return usuarioRepository.save(usuario);
    }

    // READ: Leer o listar todees (solo ADMIN, ver SecurityConfig)
    @Transactional(readOnly = true)
    public List<Usuario> listar() {
        return usuarioRepository.findAll();
    }

    // READ: Leer uno por su id
    @Transactional(readOnly = true)
    public Usuario buscarPorId(Long id) {
        return usuarioRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe el usuario con id: " + id));
    }

    // UPDATE: solo el propio usuario o un administrador.
    // La contraseña solo cambia si se envía una nueva; el rol no se puede cambiar desde aquí.
    @Transactional
    public Usuario actualizar(Long id, Usuario datos) {
        Usuario usuario1 = buscarPorId(id); //si no existe salta un error
        seguridadService.verificarDuenoOAdmin(id, "Solo puedes editar tu propio perfil.");
        validarDatos(datos);

        String correo = datos.getCorreo().trim().toLowerCase();
        if (!correo.equalsIgnoreCase(usuario1.getCorreo()) && usuarioRepository.existsByCorreoIgnoreCase(correo)) {
            throw new ConflictoException("Ya existe una cuenta con ese correo.");
        }
        usuario1.setNombre(datos.getNombre().trim());
        usuario1.setApellido(datos.getApellido().trim());
        usuario1.setCorreo(correo);
        usuario1.setFechaNacimiento(datos.getFechaNacimiento());
        usuario1.setDescripcion(datos.getDescripcion());

        String nueva = datos.getPassword();
        if (nueva != null && !nueva.isBlank()) {
            if (nueva.length() < 6) throw new ReglaNegocioException("La contraseña debe tener al menos 6 caracteres.");
            usuario1.setPassword(passwordEncoder.encode(nueva));
        }
        usuario1.setRol(rolPara(correo));
        return usuarioRepository.save(usuario1);
    }

    // DELETE: (solo ADMIN) eliminar por id junto con sus planes, inscripciones y favoritos
    @Transactional
    public void eliminar(Long id) {
        Usuario usuario = buscarPorId(id);
        if (ROL_ADMIN.equals(usuario.getRol())) {
            throw new ConflictoException("No se puede eliminar una cuenta de administrador.");
        }
        inscripcionRepository.deleteByUsuarioId(id);
        favoritoRepository.deleteByUsuarioId(id);
        for (Plan plan : planRepository.findByCreadorId(id)) {
            planService.eliminar(plan.getId());
        }
        usuarioRepository.delete(usuario);
    }

    // ---------------------------------------------------------
    // Reglas de negocio (las mismas que valida el frontend)
    // ---------------------------------------------------------
    private String rolPara(String correo) {
        return correo != null && correosAdmin.contains(correo.trim().toLowerCase()) ? ROL_ADMIN : ROL_USUARIO;
    }

    private void validarDatos(Usuario u) {
        if (u == null) throw new ReglaNegocioException("Faltan los datos del usuario.");
        if (u.getNombre() == null || !u.getNombre().trim().matches(SOLO_LETRAS))
            throw new ReglaNegocioException("El nombre solo puede contener letras.");
        if (u.getApellido() == null || !u.getApellido().trim().matches(SOLO_LETRAS))
            throw new ReglaNegocioException("Los apellidos solo pueden contener letras y espacios.");
        if (u.getCorreo() == null || !u.getCorreo().trim().matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"))
            throw new ReglaNegocioException("Ingresa un correo electrónico válido.");
        if (u.getDescripcion() != null && u.getDescripcion().length() > 250)
            throw new ReglaNegocioException("La descripción no puede superar los 250 caracteres.");
        if (u.getFechaNacimiento() != null && !u.getFechaNacimiento().isBlank()) {
            try {
                if (LocalDate.parse(u.getFechaNacimiento()).isAfter(LocalDate.now()))
                    throw new ReglaNegocioException("La fecha de nacimiento no puede ser futura.");
            } catch (DateTimeParseException e) {
                throw new ReglaNegocioException("La fecha de nacimiento debe tener el formato AAAA-MM-DD.");
            }
        }
    }
}
