import { useState } from "react";
import { supabase } from "./supabase";
import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import OrganizadorApp from './OrganizadorApp';
import ClienteApp from './ClienteApp';

// Este arquivo só faz roteamento — não tem nenhuma tela nem estado próprio.
// /organizador/*  → app do organizador (login, painel, criar, gerenciar, assentos, passageiros, embarque, financeiro)
// /passeio/:id    → app do cliente (é o link que o organizador divulga)
// Não existe nenhuma rota que leve de um para o outro além do link explícito.
function App() {
useEffect(() => {
  async function testarSupabase() {
    const { data, error } = await supabase
      .from("usuarios")
      .select("*");

    console.log("Dados do Supabase:", data);
    console.log("Erro:", error);
  }

  testarSupabase();
}, []);
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/organizador/*" element={<OrganizadorApp />} />
        <Route path="/passeio/:id" element={<ClienteApp />} />
        <Route path="/" element={<Navigate to="/organizador" replace />} />
        <Route path="*" element={<Navigate to="/organizador" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
