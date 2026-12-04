package com.example.Planea.exception;

// 400: los datos enviados no cumplen una regla de negocio
public class ReglaNegocioException extends RuntimeException {
    public ReglaNegocioException(String mensaje) {
        super(mensaje);
    }
}
