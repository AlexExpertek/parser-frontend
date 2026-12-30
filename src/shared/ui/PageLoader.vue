<script setup lang="ts">
withDefaults(defineProps<{ message?: string }>(), { message: 'Загрузка данных…' });
</script>

<template>
  <div class="pf-page-loader" role="status" aria-live="polite">
    <div class="pf-page-loader__mark">
      <span class="pf-page-loader__ring" />
      <svg viewBox="0 0 64 64" width="38" height="38" aria-hidden="true">
        <path
          d="M20 45V19h12.5c6.4 0 10.5 3.7 10.5 9.4 0 5.8-4.1 9.5-10.5 9.5H27.5V45H20Zm7.5-13.4h4.2c2.7 0 4.3-1.2 4.3-3.2 0-1.9-1.6-3.1-4.3-3.1h-4.2v6.3Z"
          fill="currentColor"
        />
      </svg>
    </div>
    <span class="pf-page-loader__text">{{ message }}</span>
  </div>
</template>

<style scoped lang="scss">
.pf-page-loader {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  width: 100%;
  min-height: 320px;
  color: var(--pf-text-2);
}

.pf-page-loader__mark {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border-radius: 22px;
  color: #ffffff;
  background: linear-gradient(135deg, #3b82f6, #1d4ed8);
  box-shadow: 0 12px 28px rgba(37, 99, 235, 0.35);
}

.pf-page-loader__ring {
  position: absolute;
  inset: -9px;
  border-radius: 28px;
  border: 3px solid transparent;
  border-top-color: var(--pf-primary);
  border-right-color: rgba(37, 99, 235, 0.25);
  animation: pfSpin 1s linear infinite;
}

.pf-page-loader__text {
  font-size: 13px;
  font-weight: 500;
  color: var(--pf-text-3);
}
</style>
