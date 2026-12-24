'use client'

import { useEffect, useRef } from 'react'
import type { SeasonalEffect } from '@/lib/love/seasons'

type Snowflake = { x: number; y: number; radius: number; speed: number; drift: number; phase: number }
type FireworkParticle = { x: number; y: number; originX: number; originY: number; vx: number; vy: number; age: number; lifetime: number; size: number; color: string }

const fireworkColors = ['#9d5360', '#a0783f', '#405b45']

export function SeasonalEffects({ effect }: { effect: SeasonalEffect }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !effect) return
    const context = canvas.getContext('2d')
    if (!context) return
    const activeCanvas = canvas
    const activeContext = context

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
    let width = window.innerWidth
    let height = window.innerHeight
    let frameId = 0
    let lastBurst = -Infinity
    const snowflakes: Snowflake[] = Array.from({ length: 66 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1.4 + Math.random() * 3,
      speed: 0.45 + Math.random() * 1.1,
      drift: -0.35 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
    }))
    const particles: FireworkParticle[] = []

    function resize() {
      width = window.innerWidth
      height = window.innerHeight
      activeCanvas.width = Math.floor(width * pixelRatio)
      activeCanvas.height = Math.floor(height * pixelRatio)
      activeContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    }

    function launchFirework(timestamp: number) {
      const centerX = width * (0.12 + Math.random() * 0.76)
      const centerY = height * (0.12 + Math.random() * 0.46)
      const color = fireworkColors[Math.floor(Math.random() * fireworkColors.length)]
      for (let index = 0; index < 54; index += 1) {
        const angle = (Math.PI * 2 * index) / 54
        const speed = 1.8 + Math.random() * 3.6
        particles.push({
          x: centerX,
          y: centerY,
          originX: centerX,
          originY: centerY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          age: 0,
          lifetime: 70 + Math.random() * 50,
          size: 2 + Math.random() * 1.7,
          color,
        })
      }
      lastBurst = timestamp
    }

    function draw(timestamp: number) {
      activeContext.clearRect(0, 0, width, height)
      if (effect === 'christmas') {
        for (const flake of snowflakes) {
          flake.y += flake.speed
          flake.x += flake.drift + Math.sin(timestamp * 0.001 + flake.phase) * 0.3
          if (flake.y > height + flake.radius * 3) {
            flake.y = -flake.radius * 2
            flake.x = Math.random() * width
          }
          if (flake.x < -8) flake.x = width + 8
          if (flake.x > width + 8) flake.x = -8
          activeContext.save()
          activeContext.translate(flake.x, flake.y)
          activeContext.strokeStyle = 'rgba(120, 145, 154, 0.65)'
          activeContext.lineWidth = 0.9
          activeContext.beginPath()
          for (let arm = 0; arm < 3; arm += 1) {
            const angle = (Math.PI * arm) / 3
            const dx = Math.cos(angle) * flake.radius
            const dy = Math.sin(angle) * flake.radius
            activeContext.moveTo(-dx, -dy)
            activeContext.lineTo(dx, dy)
          }
          activeContext.stroke()
          activeContext.restore()
        }
      } else {
        if (timestamp - lastBurst > 1100) launchFirework(timestamp)
        for (let index = particles.length - 1; index >= 0; index -= 1) {
          const particle = particles[index]
          const previousX = particle.x
          const previousY = particle.y
          particle.age += 1
          particle.x += particle.vx
          particle.y += particle.vy
          particle.vx *= 0.985
          particle.vy = particle.vy * 0.985 + 0.025
          if (particle.age >= particle.lifetime) {
            particles.splice(index, 1)
            continue
          }
          const opacity = 1 - particle.age / particle.lifetime
          activeContext.save()
          activeContext.globalAlpha = Math.max(0.25, opacity * 0.45)
          activeContext.strokeStyle = particle.color
          activeContext.lineWidth = 1.4
          activeContext.beginPath()
          activeContext.moveTo(particle.originX, particle.originY)
          activeContext.lineTo(particle.x, particle.y)
          activeContext.stroke()
          activeContext.globalAlpha = opacity
          activeContext.lineWidth = particle.size
          activeContext.lineCap = 'round'
          activeContext.beginPath()
          activeContext.moveTo(previousX, previousY)
          activeContext.lineTo(particle.x, particle.y)
          activeContext.stroke()
          activeContext.fillStyle = particle.color
          activeContext.beginPath()
          activeContext.arc(particle.x, particle.y, particle.size * 0.7, 0, Math.PI * 2)
          activeContext.fill()
          activeContext.restore()
        }
        activeContext.globalAlpha = 1
      }
      if (!reducedMotion) frameId = window.requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    draw(0)
    if (!reducedMotion) frameId = window.requestAnimationFrame(draw)

    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
    }
  }, [effect])

  if (!effect) return null
  return <canvas ref={canvasRef} className="seasonal-effects" aria-hidden="true" />
}
