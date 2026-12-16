import type { Metadata } from "next";
import { CabecalhoDaPagina, Campo, Cartao, Entrada, Selecao, Selo } from "@/components/ui/basicos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { comoAdmin } from "@/lib/configuracao";
import { celularBr } from "@/lib/formatos";
import { criarUsuario, salvarUsuario, trocarSenha } from "./acoes";

export const metadata: Metadata = { title: "Usuários" };

export default async function Usuarios() {
  const { db, sessao } = await comoAdmin();
  const [{ data: usuarios }, { data: bases }] = await Promise.all([
    db.from("perfis").select("id, nome, email, whatsapp, papel, base_id, ativo").order("ativo", { ascending: false }).order("nome"),
    db.from("bases").select("id, nome").order("nome"),
  ]);

  const opcoesDeBase = (
    <>
      <option value="" disabled>
        Escolha
      </option>
      {(bases ?? []).map((b) => (
        <option key={b.id} value={b.id}>
          {b.nome}
        </option>
      ))}
    </>
  );

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Usuários"
        descricao="Vendedor cota e acompanha as próprias negociações. Administrador vê tudo e mexe na Configuração."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {(usuarios ?? []).map((u) => (
          <Cartao key={u.id} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-sm text-slate-600">{u.email}</p>
              {u.id === sessao.perfil.id ? <Selo tom="azul">Você</Selo> : null}
              <Selo tom={u.papel === "admin" ? "ambar" : "neutro"}>
                {u.papel === "admin" ? "Administrador" : "Vendedor"}
              </Selo>
              {u.ativo ? <Selo tom="verde">Ativo</Selo> : <Selo tom="vermelho">Desativado</Selo>}
            </div>

            <Formulario acao={salvarUsuario.bind(null, u.id)} className="mt-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Nome" className="sm:col-span-2">
                  <Entrada name="nome" defaultValue={u.nome} required />
                </Campo>
                <Campo rotulo="Perfil">
                  <Selecao name="papel" defaultValue={u.papel}>
                    <option value="vendedor">Vendedor</option>
                    <option value="admin">Administrador</option>
                  </Selecao>
                </Campo>
                <Campo rotulo="Base">
                  <Selecao name="base_id" defaultValue={u.base_id ?? ""} required>
                    {opcoesDeBase}
                  </Selecao>
                </Campo>
                <Campo rotulo="WhatsApp" dica="Aparece na proposta, para o cliente responder." className="sm:col-span-2">
                  <Entrada name="whatsapp" inputMode="tel" defaultValue={celularBr(u.whatsapp)} placeholder="(11) 99999-0000" />
                </Campo>
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm text-marinho-900">
                <input type="checkbox" name="ativo" defaultChecked={u.ativo} className="accent-marinho-800" />
                Pode entrar no sistema
              </label>
              <div className="mt-3">
                <BotaoEnviar variante="secundario">Salvar</BotaoEnviar>
              </div>
            </Formulario>

            <details className="mt-4 border-t border-areia-200 pt-3">
              <summary className="cursor-pointer text-sm font-medium text-marinho-800">Trocar a senha</summary>
              <Formulario acao={trocarSenha.bind(null, u.id)} limparAoSalvar className="mt-3">
                <div className="flex flex-wrap items-end gap-2">
                  <Campo rotulo="Nova senha" className="min-w-0 flex-1 basis-48">
                    <Entrada name="senha" type="password" minLength={8} autoComplete="new-password" required />
                  </Campo>
                  <BotaoEnviar variante="secundario" salvando="Trocando…">
                    Trocar senha
                  </BotaoEnviar>
                </div>
              </Formulario>
            </details>
          </Cartao>
        ))}

        <Cartao className="h-fit p-4 sm:p-5">
          <h2 className="text-base font-semibold text-marinho-900">Novo usuário</h2>
          <Formulario acao={criarUsuario} limparAoSalvar className="mt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Nome" className="sm:col-span-2">
                <Entrada name="nome" required />
              </Campo>
              <Campo rotulo="E-mail" className="sm:col-span-2">
                <Entrada name="email" type="email" autoComplete="off" required />
              </Campo>
              <Campo rotulo="Senha" dica="Pelo menos 8 caracteres." className="sm:col-span-2">
                <Entrada name="senha" type="password" minLength={8} autoComplete="new-password" required />
              </Campo>
              <Campo rotulo="Perfil">
                <Selecao name="papel" defaultValue="vendedor">
                  <option value="vendedor">Vendedor</option>
                  <option value="admin">Administrador</option>
                </Selecao>
              </Campo>
              <Campo rotulo="Base">
                <Selecao name="base_id" defaultValue="" required>
                  {opcoesDeBase}
                </Selecao>
              </Campo>
              <Campo rotulo="WhatsApp" className="sm:col-span-2">
                <Entrada name="whatsapp" inputMode="tel" placeholder="(11) 99999-0000" />
              </Campo>
            </div>
            <div className="mt-4">
              <BotaoEnviar variante="secundario" salvando="Criando…">
                Criar usuário
              </BotaoEnviar>
            </div>
          </Formulario>
        </Cartao>
      </div>
    </div>
  );
}
