<script setup lang="ts">
import { useRoute } from 'vue-router';

const route = useRoute();

const url = route.query.url as string | undefined;

if (url) {
    localStorage.setItem('localDatexModuleUrl', url);
}

// Redirect to home page
window.location.href = '/';
</script>
