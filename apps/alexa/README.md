# Anota na Alexa

O endpoint é o próprio Worker (`/v1/alexa`). Não há Lambda nem conta AWS. A skill fica em modo de desenvolvimento, visível só para a conta Amazon que a criou.

## Ligar (uma vez, uns 10 minutos)

1. Entre em https://developer.amazon.com/alexa/console/ask com a **mesma conta Amazon do Echo** e crie uma skill: idioma **Portuguese (BR)**, tipo **Custom**, hospedagem **Provision your own**, modelo **Start from Scratch**.
2. Em **Interaction Model → JSON Editor**, cole `modelo.json`, salve e clique em **Build Model**.
3. Em **Endpoint**, escolha **HTTPS**, ponha `https://anota.joaotapparo.workers.dev/v1/alexa` em *Default Region* e escolha **"My development endpoint is a sub-domain of a domain that has a wildcard certificate from a certificate authority"**.
4. Copie o **Skill ID** (`amzn1.ask.skill…`) e grave no Worker, em `apps/server`: `pnpm exec wrangler secret put ALEXA_SKILL_ID`. Sem esse segredo a rota responde 404.
5. Em **Test**, mude de *Off* para **Development**. O Echo da mesma conta passa a responder.

## Falar

"Alexa, abrir meu anota", ou direto:

- "Alexa, pedir para meu anota anotar ligar para o síndico amanhã às nove"
- "… gastei quarenta e cinco no mercado", "… recebi cem do Fulano"
- "… pôr leite e café na lista de compras", "… o que tem na lista"
- "… o que tenho hoje", "… concluir ligar para o síndico"
- "… bebi água" (250 ml), "… bebi quinhentos mililitros"

## Segurança

A rota é pública e não usa o token, porque a Alexa não o envia. No lugar dele, todo pedido precisa ter o Skill ID certo, a assinatura SHA-256 da Amazon e no máximo 150 segundos de idade. O certificado só é buscado em `s3.amazonaws.com/echo.api/` e a cadeia precisa chegar à Amazon Root CA 1, gravada no código (vale até 2038). Quem estiver perto do Echo pode usar a skill.
