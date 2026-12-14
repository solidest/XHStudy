/**
 * 试题篮（Pinia 会话态）：选题、调顺序、清空。
 */
import { defineStore } from 'pinia'

export interface BasketItem {
  questionId: string
  year: number
  questionType: string
  score: number
  stem: string
}

export const usePaperBasket = defineStore('paperBasket', () => {
  const items = ref<BasketItem[]>([])

  const add = (q: BasketItem) => {
    if (!items.value.some((i) => i.questionId === q.questionId)) {
      items.value.push(q)
    }
  }

  const remove = (questionId: string) => {
    items.value = items.value.filter((i) => i.questionId !== questionId)
  }

  const moveUp = (index: number) => {
    if (index <= 0) return
    const arr = items.value
    ;[arr[index - 1], arr[index]] = [arr[index]!, arr[index - 1]!]
  }

  const moveDown = (index: number) => {
    if (index >= items.value.length - 1) return
    const arr = items.value
    ;[arr[index + 1], arr[index]] = [arr[index]!, arr[index + 1]!]
  }

  const clear = () => {
    items.value = []
  }

  const totalScore = computed(() => items.value.reduce((s, i) => s + i.score, 0))

  return { items, add, remove, moveUp, moveDown, clear, totalScore }
})
