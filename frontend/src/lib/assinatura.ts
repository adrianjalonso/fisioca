import { useEffect, useState } from "react";
import { getProfile, type Perfil } from "../services/auth.service";
import {
  acessoDaAssinatura,
  EVENTO_ASSINATURA_ATUALIZADA,
  type AcessoAssinatura,
} from "../components/AvisoAssinatura";

let cachePerfil: Perfil | null = null;
let cachePromessa: Promise<Perfil> | null = null;

async function carregarPerfil(): Promise<Perfil> {
  if (cachePerfil) return cachePerfil;
  if (!cachePromessa) {
    cachePromessa = getProfile()
      .then((p) => {
        cachePerfil = p;
        return p;
      })
      .finally(() => {
        cachePromessa = null;
      });
  }
  return cachePromessa;
}

export function invalidarCacheAssinatura() {
  cachePerfil = null;
}

export function useAssinatura() {
  const [perfil, setPerfil] = useState<Perfil | null>(cachePerfil);

  useEffect(() => {
    let ativo = true;

    carregarPerfil()
      .then((p) => {
        if (ativo) setPerfil(p);
      })
      .catch(() => {
        /* auth flow cuida */
      });

    const aoAtualizar = (e: Event) => {
      const detalhe = (e as CustomEvent<Perfil>).detail;
      if (detalhe) {
        cachePerfil = detalhe;
        if (ativo) setPerfil(detalhe);
      } else {
        invalidarCacheAssinatura();
        carregarPerfil()
          .then((p) => {
            if (ativo) setPerfil(p);
          })
          .catch(() => {});
      }
    };

    window.addEventListener(EVENTO_ASSINATURA_ATUALIZADA, aoAtualizar);
    return () => {
      ativo = false;
      window.removeEventListener(EVENTO_ASSINATURA_ATUALIZADA, aoAtualizar);
    };
  }, []);

  const acesso: AcessoAssinatura = perfil ? acessoDaAssinatura(perfil) : "ok";
  return { perfil, acesso, somenteLeitura: acesso === "leitura" };
}
