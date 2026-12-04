package com.example.Planea.service;

import com.example.Planea.exception.ConflictoException;
import com.example.Planea.exception.RecursoNoEncontradoException;
import com.example.Planea.exception.ReglaNegocioException;
import com.example.Planea.model.Categoria;
import com.example.Planea.model.Plan;
import com.example.Planea.model.Usuario;
import com.example.Planea.repository.CategoriaRepository;
import com.example.Planea.repository.FavoritoRepository;
import com.example.Planea.repository.InscripcionRepository;
import com.example.Planea.repository.PlanRepository;
import com.example.Planea.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Set;

/*
 * Capa Service: Aquí va la lógica de negocio.
 * El Service usa el Repository; el Repository es
 * quien habla con la BD.
 * Aquí realizaremos las Operaciones CRUD
 */

@Service
public class PlanService {

    public static final String TIPO_PUBLICO = "publico";
    public static final String TIPO_PRIVADO = "privado";
    public static final Set<String> GRUPOS_PRIVADOS = Set.of("Pareja", "Familia", "Amigos");

    private final PlanRepository planRepository;
    private final UsuarioRepository usuarioRepository;
    private final CategoriaRepository categoriaRepository;
    private final InscripcionRepository inscripcionRepository;
    private final FavoritoRepository favoritoRepository;
    private final SeguridadService seguridadService;

    // Inyección de dependencias por constructor
    public PlanService(PlanRepository planRepository,
                       UsuarioRepository usuarioRepository,
                       CategoriaRepository categoriaRepository,
                       InscripcionRepository inscripcionRepository,
                       FavoritoRepository favoritoRepository,
                       SeguridadService seguridadService) {
        this.planRepository = planRepository;
        this.usuarioRepository = usuarioRepository;
        this.categoriaRepository = categoriaRepository;
        this.inscripcionRepository = inscripcionRepository;
        this.favoritoRepository = favoritoRepository;
        this.seguridadService = seguridadService;
    }

    // CREATE: guardar un plan nuevo. El creador es SIEMPRE el usuario del token (no el que diga el JSON).
    @Transactional
    public Plan crear(Plan plan) {
        validar(plan, null);
        Usuario creador = seguridadService.usuarioActual();

        plan.setId(null);
        plan.setCreador(creador);
        plan.setCategoria(resolverCategoria(plan.getCategoria()));
        normalizarTipo(plan);
        return planRepository.save(plan);
    }

    // READ: Leer o listar todxs
    @Transactional(readOnly = true)
    public List<Plan> listar() {
        return planRepository.findAll();
    }

    // READ: Leer uno por su id
    @Transactional(readOnly = true)
    public Plan buscarPorId(Long id) {
        return planRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe el plan con id: " + id));
    }

    // UPDATE: Modificar un plan existente. Solo quien lo creó puede editarlo (el creador no cambia).
    @Transactional
    public Plan actualizar(Long id, Plan datos) {
        Plan plan1 = buscarPorId(id); //si no existe salta un error
        seguridadService.verificarDueno(idCreador(plan1), "Solo quien creó el plan puede editarlo.");
        validar(datos, plan1);

        long ocupados = inscripcionRepository.countByPlanIdAndEstadoNot(id, InscripcionService.ESTADO_CANCELADO);
        if (datos.getCupos() < ocupados) {
            throw new ConflictoException("No puedes dejar menos cupos (" + datos.getCupos()
                    + ") que personas inscritas (" + ocupados + ").");
        }

        plan1.setNombre(datos.getNombre().trim());
        plan1.setCategoria(resolverCategoria(datos.getCategoria()));
        plan1.setDescripcion(datos.getDescripcion().trim());
        plan1.setLugar(datos.getLugar().trim());
        plan1.setPresupuesto(datos.getPresupuesto());
        plan1.setFecha(datos.getFecha());
        plan1.setHora(datos.getHora());
        plan1.setCupos(datos.getCupos());
        plan1.setTipo(datos.getTipo());
        plan1.setGrupoPrivado(datos.getGrupoPrivado());
        normalizarTipo(plan1);
        return planRepository.save(plan1);
    }

    // DELETE: el creador o un administrador (moderación).
    // Primero se borran sus inscripciones y favoritos, para no romper las FK.
    @Transactional
    public void eliminar(Long id) {
        Plan plan = buscarPorId(id);
        seguridadService.verificarDuenoOAdmin(idCreador(plan), "Solo quien creó el plan o un administrador puede eliminarlo.");
        inscripcionRepository.deleteByPlanId(id);
        favoritoRepository.deleteByPlanId(id);
        planRepository.delete(plan);
    }

    // ---------------------------------------------------------
    // Reglas de negocio (las mismas que valida el frontend)
    // ---------------------------------------------------------
    private void validar(Plan p, Plan existente) {
        if (p == null) throw new ReglaNegocioException("Faltan los datos del plan.");

        String nombre = texto(p.getNombre());
        if (nombre.length() < 3 || nombre.length() > 60)
            throw new ReglaNegocioException("El nombre del plan debe tener entre 3 y 60 caracteres.");

        String lugar = texto(p.getLugar());
        if (lugar.length() < 2 || lugar.length() > 100)
            throw new ReglaNegocioException("El lugar debe tener entre 2 y 100 caracteres.");

        String descripcion = texto(p.getDescripcion());
        if (descripcion.length() < 10 || descripcion.length() > 300)
            throw new ReglaNegocioException("La descripción debe tener entre 10 y 300 caracteres.");

        if (p.getCupos() == null || p.getCupos() < 1 || p.getCupos() > 100)
            throw new ReglaNegocioException("Los cupos deben estar entre 1 y 100.");

        if (p.getPresupuesto() == null) p.setPresupuesto(0.0);
        if (p.getPresupuesto() < 0 || p.getPresupuesto() > 100000)
            throw new ReglaNegocioException("El presupuesto debe estar entre 0 y 100 000.");

        if (p.getCategoria() == null || p.getCategoria().getId() == null)
            throw new ReglaNegocioException("Selecciona una categoría.");

        // Fecha: no puede ser pasada (al editar, se permite conservar la fecha que ya tenía)
        LocalDate fecha;
        try {
            fecha = LocalDate.parse(texto(p.getFecha()));
        } catch (DateTimeParseException e) {
            throw new ReglaNegocioException("La fecha debe tener el formato AAAA-MM-DD.");
        }
        boolean mismaFecha = existente != null && p.getFecha().equals(existente.getFecha());
        if (fecha.isBefore(LocalDate.now()) && !mismaFecha)
            throw new ReglaNegocioException("No se permiten fechas anteriores a hoy.");

        try {
            LocalTime.parse(texto(p.getHora()));
        } catch (DateTimeParseException e) {
            throw new ReglaNegocioException("La hora debe tener el formato HH:MM.");
        }

        String tipo = texto(p.getTipo()).toLowerCase();
        if (!tipo.equals(TIPO_PUBLICO) && !tipo.equals(TIPO_PRIVADO))
            throw new ReglaNegocioException("El tipo de plan debe ser 'publico' o 'privado'.");
        p.setTipo(tipo);

        if (tipo.equals(TIPO_PRIVADO) && !GRUPOS_PRIVADOS.contains(texto(p.getGrupoPrivado())))
            throw new ReglaNegocioException("Escoge si tu plan privado es para Pareja, Familia o Amigos.");
    }

    private void normalizarTipo(Plan p) {
        p.setNombre(texto(p.getNombre()));
        p.setLugar(texto(p.getLugar()));
        p.setDescripcion(texto(p.getDescripcion()));
        if (TIPO_PUBLICO.equals(p.getTipo())) p.setGrupoPrivado("");
    }

    private Categoria resolverCategoria(Categoria categoria) {
        return categoriaRepository.findById(categoria.getId())
                .orElseThrow(() -> new ReglaNegocioException("La categoría seleccionada no existe."));
    }

    private static Long idCreador(Plan plan) {
        return plan.getCreador() == null ? null : plan.getCreador().getId();
    }

    private static String texto(String s) {
        return s == null ? "" : s.trim();
    }
}
