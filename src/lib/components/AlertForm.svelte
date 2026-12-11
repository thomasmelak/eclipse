<script lang="ts">
	import { enhance } from '$app/forms';
	let { title, line, form = null }: { title: string; line: string; form?: { alert?: { ok: boolean; message: string } } | null } = $props();
</script>

<form class="alert-form" method="POST" action="/?/alert" use:enhance novalidate>
	<h2>{title}</h2>
	<p class="muted">{line}</p>
	<div class="inline">
		<label class="sr" for="alert-email">Email address</label>
		<input id="alert-email" name="email" type="email" autocomplete="email" placeholder="you@address" />
		<button class="btn small">Notify me</button>
	</div>
	{#if form?.alert}<p class={form.alert.ok ? 'ok' : 'error'} role="status">{form.alert.message}</p>{/if}
</form>
