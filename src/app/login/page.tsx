'use client';

import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, UserCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/context/auth-context';
import { getUsers, type User } from '@/lib/user-service';
import { getUserLastWorkLocation } from '@/lib/user-work-location';

export default function LoginPage() {
  const { user, loginWithPassword, loginWithPin } = useAuth();
  const router = useRouter();

  const [emailOrName, setEmailOrName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loadingAction, setLoadingAction] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);

  useEffect(() => {
    if (user) {
      const lastLoc = getUserLastWorkLocation(user.id);
      router.replace(lastLoc?.path || '/dashboard');
    }
  }, [user, router]);

  useEffect(() => {
    async function load() {
      try {
        const list = await getUsers();
        const activeUsers = list.filter((u) => u.isActive !== false);
        setAvailableUsers(activeUsers);
        if (activeUsers.length > 0 && !selectedUserId) {
          setSelectedUserId(activeUsers[0].id);
        }
      } catch {
        setAvailableUsers([]);
      }
    }
    load();
  }, [selectedUserId]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoadingAction(true);
    const success = await loginWithPassword(emailOrName, password);
    setLoadingAction(false);
    if (!success) {
      setErrorMsg('Usuario o contraseña incorrectos, o cuenta desactivada.');
    }
  };

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      setErrorMsg('Selecciona un usuario para ingresar con PIN.');
      return;
    }
    setErrorMsg('');
    setLoadingAction(true);
    const success = await loginWithPin(selectedUserId, pin);
    setLoadingAction(false);
    if (!success) {
      setErrorMsg('El PIN ingresado es incorrecto o superaste el límite de intentos.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F4F6F9] dark:bg-background relative overflow-hidden">
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#1E2538]/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-3xl bg-[#1E2538] text-white font-black text-2xl shadow-md mb-1">
            D
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground font-headline">
            Difer<span className="text-[#EE5937]">acsa</span>
          </h1>
          <p className="text-xs text-muted-foreground font-medium">
            ERP Empresarial & Punto de Venta Multi-Sucursal
          </p>
        </div>

        <Card className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 shadow-xl">
          <Tabs defaultValue="password" className="space-y-5">
            <TabsList className="w-full grid grid-cols-2 bg-muted/60 p-1 rounded-full h-10">
              <TabsTrigger
                value="password"
                className="rounded-full text-xs font-bold data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                Contraseña
              </TabsTrigger>
              <TabsTrigger
                value="pin"
                className="rounded-full text-xs font-bold data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                PIN de Mostrador
              </TabsTrigger>
            </TabsList>

            {errorMsg && (
              <div
                role="alert"
                aria-live="assertive"
                className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300"
              >
                {errorMsg}
              </div>
            )}

            <TabsContent value="password" className="space-y-4 m-0">
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-identifier" className="text-xs font-bold text-foreground">
                    Usuario o Correo Electrónico
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="login-identifier"
                      name="username"
                      type="text"
                      autoComplete="username"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      placeholder="joel@diferacsa.com o joel"
                      value={emailOrName}
                      onChange={(e) => {
                        setEmailOrName(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      className="pl-10 h-11 text-sm rounded-xl"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-password" className="text-xs font-bold text-foreground">
                    Contraseña
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      enterKeyHint="done"
                      placeholder="Ingresa tu contraseña"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      className="pl-10 pr-10 h-11 text-sm rounded-xl"
                      required
                    />
                    <button
                      type="button"
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loadingAction}
                  className="w-full h-11 rounded-full bg-primary hover:bg-primary/90 text-white font-bold text-xs shadow-sm gap-2"
                >
                  <span>{loadingAction ? 'Autenticando...' : 'Iniciar Sesión Segura'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="pin" className="space-y-4 m-0">
              <form onSubmit={handlePinLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-primary" />
                    Seleccionar Colaborador
                  </Label>
                  <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-1">
                    {availableUsers.map((u) => {
                      const active = selectedUserId === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setSelectedUserId(u.id)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors ${
                            active
                              ? 'border-primary bg-primary/10'
                              : 'border-border/70 hover:bg-muted/50'
                          }`}
                        >
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="text-xs font-bold">
                              {u.name.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">{u.name}</p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {u.role} · {u.branchName || 'Casa Matriz'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-pin" className="text-xs font-bold text-foreground">
                    PIN de Acceso (4 a 8 dígitos)
                  </Label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="login-pin"
                      name="pin"
                      type="password"
                      inputMode="numeric"
                      pattern="\d{4,8}"
                      maxLength={8}
                      autoComplete="one-time-code"
                      enterKeyHint="done"
                      placeholder="••••"
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value.replace(/\D/g, ''));
                        if (errorMsg) setErrorMsg('');
                      }}
                      className="pl-10 h-11 text-center tracking-[0.4em] font-mono text-base font-bold rounded-xl"
                      required
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loadingAction}
                  className="w-full h-11 rounded-full bg-primary hover:bg-primary/90 text-white font-bold text-xs shadow-sm gap-2"
                >
                  <span>{loadingAction ? 'Verificando PIN...' : 'Ingresar con PIN'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
