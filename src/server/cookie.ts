// 名前が __Host- で始まるcookieは、このサーバーだけが書けて、ほかのサイトからは書けない
export const cookie = (name: string, value: string, seconds: number) =>
  `__Host-${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${seconds}`

export const readCookie = (request: Request, name: string) =>
  request.headers
    .get('cookie')
    ?.split('; ')
    .find((pair) => pair.startsWith(`__Host-${name}=`))
    ?.slice(`__Host-${name}=`.length)
