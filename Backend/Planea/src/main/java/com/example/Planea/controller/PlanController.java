package com.example.Planea.controller;

import com.example.Planea.model.Plan;
import com.example.Planea.service.PlanService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/planes")
public class PlanController {
    /*
     * Capa Controller: recibe las peticiones HTTP
     * y las delega al Service.
     * No lleva lógica de negocio, solo traduce
     * HTTP <--> Service
     * */

    private final PlanService planService;

    public PlanController(PlanService planService) {
        this.planService = planService;
    }

    //GET /api/planes
    @GetMapping
    public List<Plan> listar(){
        return planService.listar();
    }

    //GET /api/planes/{id}
    @GetMapping("/{id}")
    public Plan buscarPorId(@PathVariable Long id){
        return planService.buscarPorId(id);
    }

    //POST /api/planes
    @PostMapping
    public ResponseEntity<Plan> crear(@RequestBody Plan plan) {
        return ResponseEntity.status(HttpStatus.CREATED).body(planService.crear(plan));
    }

    //PUT /api/planes/{id}
    @PutMapping("/{id}")
    public Plan actualizar(@PathVariable Long id, @RequestBody Plan plan){
        return planService.actualizar(id, plan);
    }

    //DELETE /api/planes/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id){
        planService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}