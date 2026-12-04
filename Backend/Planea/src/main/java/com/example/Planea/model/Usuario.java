package com.example.Planea.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "usuarios")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String nombre;

    @Column(nullable = false, length = 100)
    private String apellido;

    @Column(nullable = false, unique = true, length = 150)
    private String correo;

    // WRITE_ONLY: se recibe al registrarse/actualizar, pero NUNCA se envía en las respuestas JSON.
    // Se guarda cifrada con BCrypt.
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    @Column(nullable = false, length = 100)
    private String password;

    @Column(length = 10)
    private String fechaNacimiento;

    @Column(length = 250)
    private String descripcion;

    // Rol del usuario: USUARIO (participante / creador) o ADMIN (moderación).
    // Lo asigna el backend; el cliente no puede cambiarlo.
    @Column(length = 20)
    private String rol;
}
