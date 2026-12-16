/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module 'virtual:avatar-catalog' {
  const catalog: {
    categories: { id: string; name: string; description: string }[]
    avatars: { id: string; name: string; category: string; src: string }[]
  }
  export default catalog
}
