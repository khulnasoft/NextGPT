export function cloudflareAIGatewayUrl(fetchUrl: string) {
  // rebuild fetchUrl, if using cloudflare ai gateway
  // document: https://developers.cloudflare.com/ai-gateway/providers/openai/

  const paths = fetchUrl.split("/");
  if ("gateway.ai.cloudflare.com" == paths[2]) {
    // is cloudflare.com ai gateway
    const provider = paths[6];
    // https://gateway.ai.cloudflare.com/v1/{account_id}/{gateway_id}/azure-openai/{resource_name}/{deployment_name}/chat/completions?api-version=2023-05-15'
    if (provider === "azure-openai") {
      // is azure gateway
      return paths.slice(0, 8).concat(paths.slice(-3)).join("/"); // rebuild ai gateway azure_url
    }
    // Most providers use:
    // https://gateway.ai.cloudflare.com/v1/{account_id}/{gateway_id}/{provider}/.../<endpoint>
    // Keep the gateway prefix + provider, and the final endpoint segments.
    if (provider && provider !== "azure-openai" && paths.length >= 8) {
      return paths.slice(0, 7).concat(paths.slice(-2)).join("/");
    }
  }
  return fetchUrl;
}
