import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const schema = z.object({
    email: z.string().email('Correo inválido'),
    password: z.string().min(1, 'Escribe tu contraseña'),
});

export default function Login() {
    const [error, setError] = useState('');
    const setSession = useAuthStore((s) => s.setSession);
    const navigate = useNavigate();
    const location = useLocation();
    const from = location.state?.from?.pathname || '/';
    // Aviso al volver del registro ("Cuenta creada. Podrás entrar cuando…")
    const notice = location.state?.notice;

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm({ resolver: zodResolver(schema) });

    const onSubmit = async (values) => {
        setError('');
        try {
            const { data } = await api.post('/login', values);
            setSession({ user: data.user, token: data.token });
            navigate(from, { replace: true });
        } catch (e) {
            setError(e.response?.data?.message || 'No se pudo iniciar sesión');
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

                {notice && !error && (
                    <p className="text-sm text-muted-foreground">{notice}</p>
                )}
                {error && <p className="text-sm text-destructive">{error}</p>}

                <Button
                    type="submit"
                    className="w-full"
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Entrando...' : 'Entrar'}
                </Button>
            </form>
        </div>
    );
}
