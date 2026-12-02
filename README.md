# Sewzeh · Aline Rocha · dados, automação e open source

Sewzeh é a marca da Aline Rocha. Entusiasta de dados e automação, sempre querendo aprender. Este é o meu portfólio: contribuições em projetos open source, os meus projetos abertos a colaboração e as ferramentas que uso.

**No ar:** https://sewzehdev.github.io

## Como o portfólio se atualiza
Os itens em destaque ficam em [`public/portfolio.json`](public/portfolio.json) (até 4 pull requests e 4 projetos). O site busca na API do GitHub o título, a situação de cada pull request (em revisão, aceito), a descrição e as estrelas dos projetos. Cada push na `main` publica de novo pelo GitHub Actions.

```json
{
  "pullRequests": ["dono/repositorio#123"],
  "projetos": ["Sewzehdev/meu-projeto"]
}
```

## Feito com
Vite · JavaScript sem framework · Canvas 2D · GSAP · Lenis · Fontsource. Ícones das ferramentas: [Simple Icons](https://simpleicons.org) (CC0).

## Rodar localmente
```bash
npm install
npm run dev      # http://localhost:5310
npm run build    # gera dist/
```

---
Aline Rocha · [sewzeh.companysp@gmail.com](mailto:sewzeh.companysp@gmail.com) · [GitHub](https://github.com/Sewzehdev) · [LinkedIn](https://www.linkedin.com/in/aline-cristina-campos-rocha-87688a146)