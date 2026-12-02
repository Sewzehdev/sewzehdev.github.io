# Sewzeh Company.dev

Site da Sewzeh Company: automações e SaaS que tiram o trabalho repetido de pequenas e médias empresas.

**No ar:** https://sewzehcompanysp-afk.github.io

## O que tem aqui
- **Hero interativo** em Canvas 2D: retrato com rastro de cacos que revela uma segunda camada ao passar o mouse, curvas de nível animadas no fundo e faixa sticky.
- **Animações** com GSAP (ScrollTrigger, SplitText, CustomEase) e rolagem suave com Lenis.
- **Diagnóstico** em 4 passos que monta a mensagem pronta para o WhatsApp e guarda a fila de atendimento (Supabase, com modo demonstração local).
- **Seção Open Source** que se atualiza sozinha: os itens escolhidos ficam em [`public/portfolio.json`](public/portfolio.json) e o status de cada pull request, a descrição e as estrelas vêm da API do GitHub.
- Publicação automática no GitHub Pages a cada push (`.github/workflows/deploy.yml`).

## Rodar localmente
```bash
npm install
cp .env.local.example .env.local   # preencha o WhatsApp (e o Supabase, se usar)
npm run dev                        # http://localhost:5300
npm run build                      # gera dist/
```

## Stack
Vite · JavaScript sem framework · GSAP · Lenis · Supabase · Fontsource

---
Aline Rocha · Fundadora & dev · [sewzeh.companysp@gmail.com](mailto:sewzeh.companysp@gmail.com)
