---
title: Charming
head:
  - - meta
    - http-equiv: refresh
      content: 0; url=/docs/introduction
---

<script setup>
import {onMounted} from "vue";
import {useRouter} from "vitepress";

// The home page is What is Charming?; Cloudflare redirects it, and this covers dev and preview.
const router = useRouter();
onMounted(() => router.go("/docs/introduction"));
</script>
