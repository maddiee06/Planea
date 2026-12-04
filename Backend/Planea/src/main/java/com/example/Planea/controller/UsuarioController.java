package com.example.Planea.controller;

import com.example.Planea.model.Usuario;
import com.example.Planea.service.UsuarioService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {
    /*
     * Capa Controller: recibe las peticiones HTTP
     * y las delega al Service.
     * No lleva lógica de negocio, solo traduce
     * HTTP <--> Service
     * */

    private final UsuarioService usuarioService;

    public UsuarioController(UsuarioService usuarioService) {
        this.usuarioService = usuarioService;
    }

    // El login está en AuthController: POST /api/auth/login (devuelve el JWT)

    //GET /api/usuarios   (solo ADMIN; la contraseña nunca se incluye en el JSON)
    @GetMapping
    public List<Usuario> listar(){
        return usuarioService.listar();
    }

    //GET /api/usuarios/{id}
    @GetMapping("/{id}")
    public Usuario buscarPorId(@PathVariable Long id){
        return usuarioService.buscarPorId(id);
    }

    //POST /api/usuarios   (registro, público)
    @PostMapping
    public ResponseEntity<Usuario> crear(@RequestBody Usuario usuario) {
        return ResponseEntity.status(HttpStatus.CREATED).body(usuarioService.crear(usuario));
    }

    //PUT /api/usuarios/{id}   (dueño o ADMIN; si no se envía "password", se conserva la actual)
    @PutMapping("/{id}")
    public Usuario actualizar(@PathVariable Long id, @RequestBody Usuario usuario){
        return usuarioService.actualizar(id, usuario);
    }

    //DELETE /api/usuarios/{id}   (solo ADMIN; borra también sus planes, inscripciones y favoritos)
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id){
        usuarioService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
