import { createContext } from "react";

export type DadosUsuario = {
  nome: string;
  email: string;
  titulo: string;
};

export interface UserContextType {
  titulo: string;
  IdUser: number;
  nome: string;
  email: string;
  atualizarUsuario: (dados: DadosUsuario) => void;
}

export const UserContext = createContext<UserContextType | undefined>(
  undefined
);
