<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useExhibitionStore } from '@/stores/exhibition'
import { EXHIBITION_STATUS_NAMES, EXHIBITION_STATUS_COLORS } from '@/types'
import type { Exhibition } from '@/types'

const router = useRouter()
const exhibitionStore = useExhibitionStore()

const activeTab = ref<'upcoming' | 'past'>('upcoming')
const isLoading = ref(true)

const upcomingExhibitions = computed(() => exhibitionStore.upcomingExhibitions)
const pastExhibitions = computed(() => exhibitionStore.pastExhibitions)
const displayExhibitions = computed(() => 
  activeTab.value === 'upcoming' ? upcomingExhibitions.value : pastExhibitions.value
)

function getStatus(exhibition: Exhibition) {
  return exhibitionStore.getExhibitionStatus(exhibition)
}

function getStatusName(exhibition: Exhibition) {
  return EXHIBITION_STATUS_NAMES[getStatus(exhibition)]
}

function getStatusColor(exhibition: Exhibition) {
  return EXHIBITION_STATUS_COLORS[getStatus(exhibition)]
}

function goToDetail(exhibitionId: string) {
  router.push(`/exhibition/${exhibitionId}`)
}

function formatDate(timestamp: number): string {
  return exhibitionStore.formatTime(timestamp)
}

onMounted(async () => {
  isLoading.value = true
  await new Promise(resolve => setTimeout(resolve, 300))
  isLoading.value = false
})
</script>

<template>
  <div class="space-y-6">
    <div class="text-center py-8 bg-gradient-to-b from-gray-900/50 to-transparent rounded-lg">
      <div class="text-6xl mb-4">🎪</div>
      <h1 class="font-vt323 text-4xl text-diary-fresh glow-text mb-2">
        巡展广场
      </h1>
      <p class="text-gray-400 font-vt323 text-lg mb-2">
        限时主题展，让你的日记登上数字艺术的舞台
      </p>
      <p class="text-gray-500 font-vt323 text-sm">
        正在进行 <span class="text-diary-fresh">{{ upcomingExhibitions.length }}</span> 场巡展
        · 已结束 <span class="text-purple-400">{{ pastExhibitions.length }}</span> 场
      </p>
    </div>

    <div class="ascii-divider text-gray-700">
      ================================================================================
    </div>

    <div class="flex gap-2 justify-center">
      <button
        class="btn-pixel px-6 py-2 font-vt323"
        :class="activeTab === 'upcoming' ? 'bg-diary-fresh/20 text-diary-fresh border-diary-fresh' : 'text-gray-500 border-gray-700'"
        @click="activeTab = 'upcoming'"
      >
        🎯 进行中 / 即将开始
      </button>
      <button
        class="btn-pixel px-6 py-2 font-vt323"
        :class="activeTab === 'past' ? 'bg-purple-500/20 text-purple-400 border-purple-500' : 'text-gray-500 border-gray-700'"
        @click="activeTab = 'past'"
      >
        📜 往期巡展
      </button>
    </div>

    <div v-if="isLoading" class="text-center py-16">
      <div class="text-4xl mb-4 animate-pulse">🎨</div>
      <p class="text-gray-500 font-vt323 text-xl">正在加载巡展信息...</p>
    </div>

    <template v-else>
      <div v-if="displayExhibitions.length === 0" class="text-center py-16 bg-gray-900/30 rounded-lg border border-gray-800">
        <div class="text-6xl mb-4 opacity-50">🎪</div>
        <p class="text-gray-500 font-vt323 text-xl mb-2">
          暂无{{ activeTab === 'upcoming' ? '进行中的' : '往期' }}巡展
        </p>
        <p class="text-gray-600 font-vt323 text-sm">
          {{ activeTab === 'upcoming' ? '敬请期待下一场精彩巡展' : '快去参加第一场巡展吧' }}
        </p>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div
          v-for="exhibition in displayExhibitions"
          :key="exhibition.id"
          class="exhibition-card bg-gray-900/50 border-2 rounded-lg cursor-pointer overflow-hidden transition-all duration-300 hover:transform hover:-translate-y-1 hover:shadow-lg"
          :style="{ borderColor: getStatusColor(exhibition) + '40' }"
          @click="goToDetail(exhibition.id)"
        >
          <div class="p-6">
            <div class="flex items-start justify-between mb-4">
              <div class="flex items-center gap-3">
                <div class="text-4xl">{{ exhibition.icon }}</div>
                <div>
                  <h3 class="font-vt323 text-xl text-white mb-1">{{ exhibition.title }}</h3>
                  <div class="flex gap-2 flex-wrap">
                    <span
                      v-for="tag in exhibition.tags"
                      :key="tag"
                      class="text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-400 font-vt323"
                    >
                      #{{ tag }}
                    </span>
                  </div>
                </div>
              </div>
              <span
                class="state-indicator text-xs font-vt323 whitespace-nowrap"
                :style="{ color: getStatusColor(exhibition), borderColor: getStatusColor(exhibition) }"
              >
                {{ getStatusName(exhibition) }}
              </span>
            </div>

            <p class="text-gray-400 text-sm mb-4 line-clamp-2 font-vt323">
              {{ exhibition.description }}
            </p>

            <div class="grid grid-cols-2 gap-3 text-sm">
              <div class="bg-gray-800/50 rounded p-2">
                <div class="text-gray-500 text-xs font-vt323 mb-1">📅 展览时间</div>
                <div class="text-gray-300 font-vt323 text-xs">
                  {{ formatDate(exhibition.startTime) }} - {{ formatDate(exhibition.endTime) }}
                </div>
              </div>
              <div class="bg-gray-800/50 rounded p-2">
                <div class="text-gray-500 text-xs font-vt323 mb-1">👥 报名人数</div>
                <div class="text-gray-300 font-vt323 text-xs">
                  {{ exhibition.currentParticipants }} / {{ exhibition.maxParticipants }}
                </div>
              </div>
            </div>

            <div class="mt-4 pt-4 border-t border-gray-800 flex items-center justify-between">
              <div class="text-xs text-gray-500 font-vt323">
                策展人：<span class="text-diary-fresh">{{ exhibition.curator }}</span>
              </div>
              <button
                class="btn-pixel text-xs px-3 py-1"
                :style="{ 
                  color: getStatusColor(exhibition), 
                  borderColor: getStatusColor(exhibition) 
                }"
                @click.stop="goToDetail(exhibition.id)"
              >
                查看详情 →
              </button>
            </div>
          </div>

          <div class="h-1 bg-gray-800">
            <div
              class="h-full transition-all duration-300"
              :style="{ 
                width: Math.min(100, (exhibition.currentParticipants / exhibition.maxParticipants) * 100) + '%',
                backgroundColor: getStatusColor(exhibition)
              }"
            ></div>
          </div>
        </div>
      </div>
    </template>

    <div class="ascii-divider text-gray-700 mt-12">
      ================================================================================
    </div>

    <div class="text-center text-gray-600 font-vt323 text-sm py-4">
      <p>💡 小贴士：巡展名额有限，优秀的日记作品更容易入选哦</p>
    </div>
  </div>
</template>

<style scoped>
.exhibition-card:hover {
  box-shadow: 0 0 20px rgba(57, 255, 20, 0.2);
}
</style>
