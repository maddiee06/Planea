package com.example.Planea.exception;

// 403: el usuario tiene sesión, pero no puede hacer esta acción (no es dueño ni administrador)
public class AccesoDenegadoException extends RuntimeException {
    public AccesoDenegadoException(String mensaje) {
        super(mensaje);
    }
}
