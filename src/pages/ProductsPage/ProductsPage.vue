<script setup lang="ts">
import PageHeader from '@/shared/ui/PageHeader.vue';
import ProductsExplorer from '@/widgets/ProductsExplorer/ProductsExplorer.vue';
</script>

<template>
  <div class="pf-page">
    <PageHeader
      eyebrow="Результаты парсинга"
      title="Товары"
      subtitle="Все найденные товары и страницы: фильтруйте по задаче и источнику, ищите по названию или артикулу"
    />
    <ProductsExplorer sync-url show-run-filter show-export />
  </div>
</template>
