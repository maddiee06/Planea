package com.example.Planea.controller;

import com.example.Planea.model.Inscripcion;
import com.example.Planea.service.InscripcionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/inscripciones")
public class InscripcionController {
    /*
    * Capa Controller: recibe las peticiones HTTP
    * y las delega al Service.
    * No lleva lógica de negocio, solo traduce
    * HTTP <--> Service
    * */

    private final InscripcionService inscripcionService;

    public InscripcionController(InscripcionService inscripcionService) {
        this.inscripcionService = inscripcionService;
    }

    //GET /api/inscripciones
    @GetMapping
    public List<Inscripcion> listar(){
        return inscripcionService.listar();
    }

    //GET /api/inscripciones/{id}
    @GetMapping("/{id}")
    public Inscripcion buscarPorId(@PathVariable Long id){
        return inscripcionService.buscarPorId(id);
    }

    //GET /api/inscripciones/usuario/{usuarioId}
    @GetMapping("/usuario/{usuarioId}")
    public List<Inscripcion> listarPorUsuario(@PathVariable Long usuarioId){
        return inscripcionService.listarPorUsuario(usuarioId);
    }

    //GET /api/inscripciones/plan/{planId}   (para contar cupos ocupados)
    @GetMapping("/plan/{planId}")
    public List<Inscripcion> listarPorPlan(@PathVariable Long planId){
        return inscripcionService.listarPorPlan(planId);
    }

    //POST /api/inscripciones
    @PostMapping
    public ResponseEntity<Inscripcion> crear(@RequestBody Inscripcion inscripcion) {
        return ResponseEntity.status(HttpStatus.CREATED).body(inscripcionService.crear(inscripcion));
    }

    //PUT /api/inscripciones/{id}
    @PutMapping("/{id}")
    public Inscripcion actualizar(@PathVariable Long id, @RequestBody Inscripcion inscripcion){
        return inscripcionService.actualizar(id, inscripcion);
    }

    //DELETE /api/inscripciones/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id){
        inscripcionService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
