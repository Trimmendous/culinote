' Cook.brs: full-screen, one-step-at-a-time directions with step timers. Mirrors web/js/cook.js.
' A step whose text mentions a duration ("simmer 3–4 minutes") gets a timer (steps[].timer, in seconds,
' worked out by tools/build_data.py). OK starts or stops it; it keeps running on other steps and screens.

sub cookBuild()
    kl = m.L.cook
    cc = m.L.colors
    m.cookG = mkGroup(m.root, 0, 0)
    m.cookG.visible = false
    m.cookBg = mkPoster(m.cookG, kl.bg, 0, 0, 1920, 1080)
    m.cTitle = mkLabel(m.cookG, "", "script", kl.title.size, cc.ink, kl.title.x, kl.title.y, kl.title.w, "center", 0)
    m.cCounter = mkLabel(m.cookG, "", "serifBold", kl.counter.size, cc.rust, kl.counter.x, kl.counter.y, kl.counter.w, "center", 0)
    mkPoster(m.cookG, "images/ui/ring_lg.png", kl.ring.x, kl.ring.y, kl.ring.s, kl.ring.s)
    m.cNum = mkLabel(m.cookG, "", "serifBold", kl.ring.size, cc.goldLight, kl.ring.x, kl.ring.y + 14, kl.ring.s, "center", 0)
    m.cLead = mkLabel(m.cookG, "", "serifBold", kl.lead.size, cc.ink, kl.lead.x, kl.lead.y, kl.lead.w, "center", 0)
    m.cText = mkLabel(m.cookG, "", "serif", kl.text.size, cc.ink, kl.text.x, kl.text.y, kl.text.w, "center", 0)
    m.cText.wrap = true
    timer = kl.timer
    m.cTimerG = mkGroup(m.cookG, timer.x, timer.y)
    mkRect(m.cTimerG, "0xA7783CFF", 0, 0, timer.w, timer.h)
    mkRect(m.cTimerG, "0xEED8AFFF", 2, 2, timer.w - 4, timer.h - 4)
    mkPoster(m.cTimerG, "images/ui/icon_clock.png", 20, 14, timer.icon, timer.icon)
    m.cTimerLabel = mkLabel(m.cTimerG, "", "serifBold", timer.size, cc.ink, 70, 0, timer.w - 100, "center", 0)
    m.cTimerSource = mkLabel(m.cTimerG, "", "serif", timer.sourceSize, cc.inkSoft, 70, 38, timer.w - 100, "center", 0)
    m.cTimerProgress = mkRect(m.cTimerG, cc.rust, 2, timer.h - 9, 0, 7)
    m.cDots = mkGroup(m.cookG, 0, kl.dots.y)
    m.cHint = mkLabel(m.cookG, "", "serif", kl.hint.size, cc.inkSoft, kl.hint.x, kl.hint.y, kl.hint.w, "center", 0)
    m.cs = { sIdx: 0 }
    m.timer = { on: false, done: false, endMs: 0, left: 0, rid: "", step: -1, lead: "" }
    m.wakeN = 0
    m.cTick = m.top.createChild("Timer")
    m.cTick.duration = 1
    m.cTick.repeat = true
    m.cTick.observeField("fire", "cookTick")
end sub

sub cookBadgeBuild()
    badge = m.L.timerBadge
    cc = m.L.colors
    m.timerBadge = mkGroup(m.root, 0, 0)
    m.timerBadgeRing = mkPoster(m.timerBadge, "images/ui/focus.9.png", -14, -14, badge.w + 28, badge.h + 28)
    mkPoster(m.timerBadge, "images/ui/parchment.9.png", 0, 0, badge.w, badge.h)
    m.timerBadgeStatus = mkLabel(m.timerBadge, "", "serifBold", badge.statusSize, cc.rust, 20, 5, badge.w - 40, "left", 0)
    m.timerBadgeStep = mkLabel(m.timerBadge, "", "serifBold", badge.stepSize, cc.ink, 20, 47, badge.w - 40, "left", 0)
    m.timerBadgeRecipe = mkLabel(m.timerBadge, "", "serif", badge.recipeSize, cc.inkSoft, 20, 77, badge.w - 40, "left", 0)
    m.timerChime = m.top.createChild("SoundEffect")
    m.timerChime.uri = "pkg:/sounds/timer-done.wav"
end sub

sub cookBadgeRender()
    t = m.timer
    badge = m.L.timerBadge
    m.timerBadge.visible = (t.on or t.done) and (m.screen <> "cook" or m.menuOpen)
    m.timerBadgeRing.visible = m.timerBadgeFocused and not m.menuOpen
    m.rFocus.visible = not m.timerBadgeFocused
    m.rHi.visible = not m.timerBadgeFocused
    v = m.L.home.version
    versionY = v.y
    if m.screen = "home" and m.timerBadge.visible then versionY = badge.home[1] + badge.h + 4
    m.homeVersion.translation = [v.x, versionY]
    if not m.timerBadge.visible then return
    m.timerBadge.translation = badge.home
    if m.screen = "recipe" then m.timerBadge.translation = badge.recipe
    if t.on
        status = cookClock(t.left) + " left"
        action = "View timer"
    else
        status = "Time's up"
        action = "Dismiss"
    end if
    if cookBadgeCanSelect()
        if m.timerBadgeFocused then action = "OK to " + LCase(action)
        status = status + " · " + action
    end if
    m.timerBadgeStatus.text = status
    m.timerBadgeStep.text = cookTimerStep()
    m.timerBadgeRecipe.text = t.title
end sub

function cookBadgeCanSelect() as boolean
    return m.timerBadge.visible and not m.menuOpen and m.screen <> "cook" and (m.screen <> "recipe" or m.rs.zone <> "servingsEdit")
end function

sub cookBadgeFocus(focused as boolean)
    if m.timerBadgeFocused = focused then return
    m.timerBadgeFocused = focused
    if m.screen = "home" then homeRender()
    cookBadgeRender()
end sub

function cookBadgeKey(key as string) as boolean
    if key = "OK"
        cookBadgeActivate()
        return true
    end if
    if key = "back" or (m.screen = "home" and (key = "left" or key = "down")) or (m.screen = "recipe" and key = "right")
        cookBadgeFocus(false)
        return true
    end if
    return key = "up" or key = "down" or key = "left" or key = "right"
end function

sub cookBadgeActivate()
    if not cookBadgeCanSelect() then return
    t = m.timer
    cookBadgeFocus(false)
    if t.done
        cookDismissTimer()
        return
    end if
    if m.screen <> "recipe" or m.rec.id <> t.rid then recipeOpen(t.rpos)
    cookOpen(t.step)
end sub

sub cookOpen(stepIdx as integer)
    m.cs = { sIdx: stepIdx }
    showScreen("cook")
    cookRender()
    m.cTick.control = "start"
    cookKeepAwake()
end sub

sub cookRender()
    kl = m.L.cook
    r = m.rec
    n = r.steps.Count()
    i = m.cs.sIdx
    s = r.steps[i]
    m.cTitle.text = r.title
    m.cCounter.text = "Step " + (i + 1).ToStr() + " of " + n.ToStr()
    m.cNum.text = (i + 1).ToStr()
    m.cLead.text = s.lead
    m.cText.text = recipeStepText(i)
    cookFitText()
    timed = recipeStepTiming(i).timer > 0
    if timed and i = n - 1
        m.cHint.text = "Last step   ·   OK: start or stop the timer   ·   Left: previous   ·   Play or Back: recipe"
    else if timed
        m.cHint.text = "OK: start or stop the timer   ·   Right: next step   ·   Left: previous   ·   Play or Back: recipe"
    else if i = n - 1
        m.cHint.text = "Last step. Enjoy your meal!   ·   Left: previous   ·   Play or Back: return to the recipe"
    else
        m.cHint.text = "Right or OK: next step   ·   Left: previous   ·   Play or Back: return to the recipe"
    end if
    removeKids(m.cDots)
    total = n * kl.dots.s + (n - 1) * kl.dots.gap
    x0 = (1920 - total) / 2
    for d = 0 to n - 1
        uri = "images/ui/dot_off.png"
        if d <= i then uri = "images/ui/dot_on.png"
        mkPoster(m.cDots, uri, x0 + d * (kl.dots.s + kl.dots.gap), 0, kl.dots.s, kl.dots.s)
    end for
    cookTimerRender()
end sub

sub cookFitText()
    layout = m.L.cook.text
    size = layout.size
    chars = Len(m.cText.text)
    m.cText.font = uiFont("serif", size)
    while size > layout.minSize and textHeight(m.cText, size, chars, layout.w) > layout.h
        size = size - 2
        m.cText.font = uiFont("serif", size)
    end while
end sub

sub cookTimerRender()
    kl = m.L.cook.timer
    s = recipeStepTiming(m.cs.sIdx)
    t = m.timer
    txt = ""
    hasSource = t.on or t.done
    if t.on
        txt = cookClock(t.left) + " left"
        if cookTimerIsCurrent()
            txt = txt + "   ·   Stop timer"
        else if s.timer > 0
            txt = txt + "   ·   Switch to " + s.timerText + " timer"
        end if
    else if t.done
        txt = "Time's up   ·   Dismiss"
    else if s.timer > 0
        txt = "Start " + s.timerText + " timer"
    end if
    m.cTimerG.visible = (txt <> "")
    m.cTimerLabel.text = txt
    m.cTimerLabel.translation = [70, 12]
    m.cTimerSource.visible = hasSource
    m.cTimerProgress.visible = hasSource
    if hasSource
        m.cTimerLabel.translation = [70, 0]
        source = cookTimerStep()
        if t.rid <> m.rec.id then source = t.title + " · " + source
        m.cTimerSource.text = source
        m.cTimerProgress.width = (kl.w - 4) * (1 - t.left / t.duration)
    end if
end sub

function cookTimerStep() as string
    return "Step " + (m.timer.step + 1).ToStr() + " · " + m.timer.lead
end function

function cookTimerIsCurrent() as boolean
    t = m.timer
    return t.on and t.rid = m.rec.id and t.step = m.cs.sIdx
end function

sub cookDismissTimer()
    m.timer.done = false
    cookBadgeRender()
    if m.screen = "cook" then cookTimerRender()
end sub

sub cookNotifyTimerDone()
    showToast("Time's up: " + m.timer.lead)
    m.timerChime.control = "stop"
    m.timerChime.control = "play"
end sub

' 75 -> "1:15", 3725 -> "1:02:05"
function cookClock(sec as integer) as string
    h = Int(sec / 3600)
    mn = Int((sec - h * 3600) / 60)
    sc = sec - h * 3600 - mn * 60
    ss = sc.ToStr()
    if sc < 10 then ss = "0" + ss
    if h = 0 then return mn.ToStr() + ":" + ss
    ms = mn.ToStr()
    if mn < 10 then ms = "0" + ms
    return h.ToStr() + ":" + ms + ":" + ss
end function

sub cookTimerToggle()
    t = m.timer
    if t.done
        cookDismissTimer()
    else if cookTimerIsCurrent()
        t.on = false
        showToast("Timer stopped")
    else
        cookTimerStart()
    end if
end sub

sub cookTimerStart()
    s = recipeStepTiming(m.cs.sIdx)
    lead = m.rec.steps[m.cs.sIdx].lead
    if Right(lead, 1) = "." then lead = Left(lead, Len(lead) - 1)
    m.timer = { on: true, done: false, endMs: nowMs() + s.timer * 1000, left: s.timer, duration: s.timer, rid: m.rec.id, rpos: m.rs.rpos, title: m.rec.title, step: m.cs.sIdx, lead: lead }
    m.cTick.control = "start"
    showToast(s.timerText + " timer started")
end sub

' Fires every second while cook mode is open or a timer is running.
sub cookTick()
    t = m.timer
    if t.on
        t.left = Int((t.endMs - nowMs() + 999) / 1000)
        if t.left <= 0
            t.on = false
            t.done = true
            t.left = 0
            cookNotifyTimerDone()
        end if
    end if
    cookBadgeRender()
    if m.screen = "cook" then cookTimerRender()
    if m.screen = "cook" or t.on
        m.wakeN = m.wakeN + 1
        if m.wakeN >= 30
            m.wakeN = 0
            cookKeepAwake()
        end if
    else
        m.cTick.control = "stop"
    end if
end sub

' Long simmering steps shouldn't trip the screensaver: count cook mode as activity.
sub cookKeepAwake()
    am = CreateObject("roAppManager")
    if am <> invalid then am.UpdateLastKeyPressTime()
end sub

function cookKey(key as string) as boolean
    n = m.rec.steps.Count()
    if key = "left" or key = "rewind" or key = "up"
        if m.cs.sIdx > 0 then m.cs.sIdx = m.cs.sIdx - 1
    else if key = "OK" and (recipeStepTiming(m.cs.sIdx).timer > 0 or m.timer.done)
        cookTimerToggle()
    else if key = "right" or key = "fastforward" or key = "down" or key = "OK"
        if m.cs.sIdx < n - 1
            m.cs.sIdx = m.cs.sIdx + 1
        else if key = "OK"
            showToast("Bon appétit!")
        end if
    else if key = "play" or key = "back"
        showScreen("recipe")
        recipeFocusStep(m.cs.sIdx)
        return true
    else
        return false
    end if
    cookRender()
    return true
end function
