package com.example.Planea.service;

import com.example.Planea.exception.ConflictoException;
import com.example.Planea.exception.RecursoNoEncontradoException;
import com.example.Planea.exception.ReglaNegocioException;
import com.example.Planea.model.Inscripcion;
import com.example.Planea.model.Plan;
import com.example.Planea.model.Usuario;
import com.example.Planea.repository.InscripcionRepository;
import com.example.Planea.repository.PlanRepository;
import com.example.Planea.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/*
* Capa Service: Aquí va la lógica de negocio.
* El Service usa el Repository; el Repository es
* quien habla con la BD.
* Aquí realizaremos las Operaciones CRUD
*/

@Service
public class InscripcionService {

    public static final String ESTADO_CONFIRMADO = "CONFIRMADO";
    public static final String ESTADO_CANCELADO = "CANCELADO";

    private final InscripcionRepository inscripcionRepository;
    private final UsuarioRepository usuarioRepository;
    private final PlanRepository planRepository;
    private final SeguridadService seguridadService;

    // Inyección de dependencias por constructor
    public InscripcionService(InscripcionRepository inscripcionRepository,
                              UsuarioRepository usuarioRepository,
                              PlanRepository planRepository,
                              SeguridadService seguridadService) {
        this.inscripcionRepository = inscripcionRepository;
        this.usuarioRepository = usuarioRepository;
        this.planRepository = planRepository;
        this.seguridadService = seguridadService;
    }

    // CREATE: guardar una inscripción nueva (unirse a un plan).
    // El usuario que se inscribe es SIEMPRE el dueño del token.
    @Transactional
    public Inscripcion crear(Inscripcion inscripcion) {
        if (inscripcion.getPlan() == null || inscripcion.getPlan().getId() == null) {
            throw new ReglaNegocioException("La inscripción necesita un plan.");
        }
        Usuario usuario = seguridadService.usuarioActual();
        Plan plan = planRepository.findById(inscripcion.getPlan().getId())
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe el plan."));

        // Reglas: unirse a planes de otros, que no hayan pasado y con cupo disponible
        if (plan.getCreador() != null && plan.getCreador().getId().equals(usuario.getId())) {
            throw new ReglaNegocioException("No puedes inscribirte a un plan que tú organizas.");
        }
        if (plan.getFecha() != null && LocalDate.parse(plan.getFecha()).isBefore(LocalDate.now())) {
            throw new ReglaNegocioException("Este plan ya finalizó.");
        }
        if (inscripcionRepository.existsByUsuarioIdAndPlanIdAndEstadoNot(usuario.getId(), plan.getId(), ESTADO_CANCELADO)) {
            throw new ConflictoException("Ya estás inscrito/a en este plan.");
        }
        long ocupados = inscripcionRepository.countByPlanIdAndEstadoNot(plan.getId(), ESTADO_CANCELADO);
        if (plan.getCupos() != null && ocupados >= plan.getCupos()) {
            throw new ConflictoException("Este plan ya no tiene cupos disponibles.");
        }

        inscripcion.setId(null);
        inscripcion.setUsuario(usuario);
        inscripcion.setPlan(plan);
        inscripcion.setEstado(ESTADO_CONFIRMADO);
        inscripcion.setFechaInscripcion(LocalDateTime.now());
        return inscripcionRepository.save(inscripcion);
    }

    // READ: Leer o listar todxs
    @Transactional(readOnly = true)
    public List<Inscripcion> listar() {
        return inscripcionRepository.findAll();
    }

    // READ: Leer uno por su id
    @Transactional(readOnly = true)
    public Inscripcion buscarPorId(Long id) {
        return inscripcionRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe la inscripción con id: " + id));
    }

    // READ: Listar inscripciones por id de usuario (las propias, o cualquiera si es ADMIN)
    @Transactional(readOnly = true)
    public List<Inscripcion> listarPorUsuario(Long usuarioId) {
        seguridadService.verificarDuenoOAdmin(usuarioId, "Solo puedes ver tus propias inscripciones.");
        return inscripcionRepository.findByUsuarioId(usuarioId);
    }

    // READ: Listar inscripciones de un plan (para contar cupos)
    @Transactional(readOnly = true)
    public List<Inscripcion> listarPorPlan(Long planId) {
        return inscripcionRepository.findByPlanId(planId);
    }

    // UPDATE: Modificar una inscripción existente (ej. cambiar estado)
    @Transactional
    public Inscripcion actualizar(Long id, Inscripcion datos) {
        Inscripcion inscripcion1 = buscarPorId(id);
        seguridadService.verificarDuenoOAdmin(inscripcion1.getUsuario().getId(), "Solo puedes modificar tus propias inscripciones.");
        String estado = datos.getEstado() == null ? "" : datos.getEstado().trim().toUpperCase();
        if (!estado.equals(ESTADO_CONFIRMADO) && !estado.equals(ESTADO_CANCELADO)) {
            throw new ReglaNegocioException("El estado debe ser CONFIRMADO o CANCELADO.");
        }
        inscripcion1.setEstado(estado);
        return inscripcionRepository.save(inscripcion1);
    }

    // DELETE: eliminar por id
    @Transactional
    public void eliminar(Long id) {
        Inscripcion inscripcion = buscarPorId(id);
        seguridadService.verificarDuenoOAdmin(inscripcion.getUsuario().getId(), "Solo puedes cancelar tus propias inscripciones.");
        inscripcionRepository.delete(inscripcion);
    }
}
