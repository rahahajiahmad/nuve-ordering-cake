export default {
  base: "./",
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.nuve-demo.sqlite*'] },
    watch: { ignored: ['**/.nuve-demo.sqlite*'] },
  },
};
