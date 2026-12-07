import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const schema = z
    .object({
        name: z.string().min(2, 'Escribe tu nombre'),
        last_name: z.string().min(2, 'Escribe tu apellido'),
        email: z.string().email('Correo inválido'),
        password: z.string().min(8, 'Mínimo 8 caracteres'),
        password_confirmation: z.string(),
    })
    .refine((v) => v.password === v.password_confirmation, {
        message: 'Las contraseñas no coinciden',
        path: ['password_confirmation'],
    });

export default function Register() {
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const {
        register,
        handleSubmit,
        setError: setFieldError,
        formState: { errors, isSubmitting },
    } = useForm({ resolver: zodResolver(schema) });

    const onSubmit = async (values) => {
        setError('');
        try {
            // La cuenta nace sin acceso (users.is_active) y sin token: se
            // regresa al login con el aviso del servidor
            const { data } = await api.post('/register', values);
            navigate('/login', {
                replace: true,
                state: { notice: data.message },
            });
        } catch (e) {
            // Laravel responde 422 con { errors: { campo: ["mensaje"] } }
            const serverErrors = e.response?.data?.errors;
            if (e.response?.status === 422 && serverErrors) {
                Object.entries(serverErrors).forEach(([field, messages]) => {
                    setFieldError(field, { message: messages[0] });
                });
            } else {
                setError(
                    e.response?.data?.message || 'No se pudo crear la cuenta'
                );
            }
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center p-4">
            <form
                onSubmit={handleSubmit(onSubmit)}
                className="w-full max-w-sm space-y-4 rounded-lg border bg-card p-6"
            >
                <h1 className="text-center text-xl font-bold text-primary">
                    NEÓN GONZ
                </h1>
                <p className="text-center text-sm text-muted-foreground">
                    Crear cuenta
                </p>

                <div className="space-y-1.5">
                    <Label htmlFor="name">Nombre</Label>
                    <Input id="name" {...register('name')} />
                    {errors.name && (
                        <p className="text-sm text-destructive">
                            {errors.name.message}
                        </p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="last_name">Apellido</Label>
                    <Input id="last_name" {...register('last_name')} />
                    {errors.last_name && (
                        <p className="text-sm text-destructive">
                            {errors.last_name.message}
                        </p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="email">Correo</Label>
                    <Input id="email" type="email" {...register('email')} />
                    {errors.email && (
                        <p className="text-sm text-destructive">
                            {errors.email.message}
                        </p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="password">Contraseña</Label>
                    <Input
                        id="password"
                        type="password"
                        {...register('password')}
                    />
                    {errors.password && (
                        <p className="text-sm text-destructive">
                            {errors.password.message}
                        </p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="password_confirmation">
                        Confirmar contraseña
                    </Label>
                    <Input
                        id="password_confirmation"
                        type="password"
                        {...register('password_confirmation')}
                    />
                    {errors.password_confirmation && (
                        <p className="text-sm text-destructive">
                            {errors.password_confirmation.message}
                        </p>
                    )}
                </div>

                {error && <p className="text-sm text-destructive">{error}</p>}

                <Button
                    type="submit"
                    className="w-full"
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Creando...' : 'Crear cuenta'}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                    ¿Ya tienes cuenta?{' '}
                    <Link to="/login" className="text-primary hover:underline">
                        Inicia sesión
                    </Link>
                </p>
            </form>
        </div>
    );
}
