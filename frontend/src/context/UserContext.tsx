import type { ReactNode } from "react";
import { UserContext, type DadosUsuario } from "./user-context";

interface UserProviderProps {
  children: ReactNode;
  titulo: string;
  IdUser: number;
  nome: string;
  email: string;
  atualizarUsuario: (dados: DadosUsuario) => void;
}

export function UserProvider({
  children,
  titulo,
  nome,
  IdUser,
  email,
  atualizarUsuario,
}: UserProviderProps) {
  return (
    <UserContext.Provider
      value={{ titulo, nome, IdUser, email, atualizarUsuario }}
    >
      {children}
    </UserContext.Provider>
  );
}
