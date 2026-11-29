' Restaurant-menu Home. Mirrors web/js/home.js.

sub homeBuild()
    hl = m.L.home
    cc = m.L.colors
    accent = "0x732E29FF"
    m.homeG = mkGroup(m.root, 0, 0)
    m.homeG.visible = false
    m.homeBg = mkPoster(m.homeG, hl.bg, 0, 0, 1920, 1080)
    f = hl.filter
    filter = mkGroup(m.homeG, f.x, f.y)
    m.homeFilterFocus = mkRect(filter, "0xC6A27377", -2, -2, f.w + 4, f.h + 4)
    m.homeFilterBody = mkRect(filter, "0x37231BFF", 0, 0, f.w, f.h)
    m.homeFilterLabel = mkLabel(filter, "", "serifBold", 25, cc.goldLight, 0, 6, f.w, "center", 0)
    m.homeFilterNote = mkLabel(m.homeG, "", "serif", 23, "0xE1C79FFF", f.x + f.w + 22, f.y + 8, 720, "left", 0)
    v = hl.version
    m.homeVersion = mkLabel(m.homeG, "v" + m.D.app.version + "  ·  * Options", "serif", v.size, "0xE9D4B0FF", v.x, v.y, v.w, "right", 0)

    mkLabel(m.homeG, "Culinote", "masthead", 109, accent, 206, 170, 698, "center", 0)
    mkLabel(m.homeG, "Recipe Menu", "serif", 29, accent, 206, 274, 698, "center", 0)
    m.homeFeature = mkGroup(m.homeG, 0, 0)
    photo = hl.photo
    mkRect(m.homeFeature, "0xB18B5EFF", photo.x, photo.y, photo.w, photo.h)
    mkRect(m.homeFeature, "0xF7EBD5FF", photo.x + 1, photo.y + 1, photo.w - 2, photo.h - 2)
    m.homePhoto = mkThumb(m.homeFeature, "", photo.x + 8, photo.y + 8, photo.w - 16, photo.h - 16)
    m.homeTitle = mkLabel(m.homeFeature, "", "serifBold", 46, accent, photo.x, 714, photo.w, "center", 0)
    m.homeDescription = mkLabel(m.homeFeature, "", "serif", 27, cc.inkSoft, photo.x + 12, 772, photo.w - 24, "center", 2)
    mkLabel(m.homeFeature, "Open recipe ›", "serif", 25, accent, 477, 854, 154, "center", 0)
    mkRect(m.homeFeature, "0xBC9864FF", 488, 890, 132, 1)

    m.homeSectionTitle = mkLabel(m.homeG, "", "serif", 76, accent, 1025, 189, 645, "left", 0)
    m.homeTotalLabel = mkLabel(m.homeG, "TOTAL TIME", "serif", 18, cc.inkSoft, 1562, 242, 154, "right", 0)
    mkRect(m.homeG, "0xC6A773FF", 1025, 290, 691, 1)
    mkRect(m.homeG, "0xC6A773FF", 1025, 295, 691, 1)
    m.homeEmpty = mkLabel(m.homeG, "No recipes match these exclusions.", "serif", 30, cc.inkSoft, 1025, 331, 690, "left", 2)
    list = hl.list
    m.homeItems = []
    for i = 0 to hl.pageSize - 1
        g = mkGroup(m.homeG, list.x, list.y + i * list.rowH)
        hi = mkRect(g, "0xB3793C23", 0, 0, list.w, list.rowH - 1)
        edge = mkRect(g, accent, 0, 0, 3, list.rowH - 1)
        item = {group: g, hi: hi, edge: edge,
            photo: mkThumb(g, "", 10, 15, list.thumbW, list.thumbH),
            title: mkLabel(g, "", "serifBold", 32, cc.ink, 125, 9, list.w - 234, "left", 0),
            desc: mkLabel(g, "", "serif", 23, cc.inkSoft, 125, 53, list.w - 234, "left", 2),
            time: mkLabel(g, "", "serif", 23, accent, list.w - 105, 14, 93, "right", 2)}
        mkRect(g, "0xB9956466", 0, list.rowH - 1, list.w, 1)
        m.homeItems.Push(item)
    end for

    mkRect(m.homeG, "0xC6A773FF", 1025, 833, 691, 1)
    m.homePrevious = mkLabel(m.homeG, "‹ Previous", "serif", 24, accent, 1025, 849, 105, "left", 0)
    m.homePageNumber = mkLabel(m.homeG, "", "serif", 24, cc.inkSoft, 1211, 849, 320, "center", 0)
    m.homeNext = mkLabel(m.homeG, "Next ›", "serif", 24, accent, 1649, 849, 67, "right", 0)
    m.homeTabs = mkGroup(m.homeG, hl.tabs.x, hl.tabs.y)

    byTitle = {}
    for each category in m.D.categories
        byTitle[category] = {title: category, items: []}
    end for
    for i = 0 to m.D.recipes.Count() - 1
        byTitle[m.D.recipes[i].category].items.Push(i)
    end for
    m.homeCategories = []
    for each category in hl.sectionOrder
        if byTitle.DoesExist(category)
            m.homeCategories.Push(byTitle[category])
            byTitle.Delete(category)
        end if
    end for
    for each category in m.D.categories
        if byTitle.DoesExist(category) then m.homeCategories.Push(byTitle[category])
    end for
    m.homeAvoid = loadIngredientExclusions()
    homeApplyFilter()
end sub

sub homeApplyFilter()
    oldPage = 0
    oldRow = invalid
    oldRecipe = -1
    if m.hs <> invalid
        oldPage = m.hs.row
        if oldPage < m.rows.Count() then oldRow = m.rows[oldPage]
        if oldRow <> invalid then oldRecipe = oldRow.items[m.hs.cols[oldPage]]
    end if
    m.rows = []
    m.homeSections = []
    m.homeMatches = []
    capacity = m.L.home.pageSize
    for each category in m.homeCategories
        items = []
        for each index in category.items
            excluded = false
            recipe = recipeAt(index)
            for each ingredient in recipe.ingredientFilters
                if m.homeAvoid.DoesExist(ingredient)
                    excluded = true
                    exit for
                end if
            end for
            if not excluded
                items.Push(index)
                m.homeMatches.Push(index)
            end if
        end for
        if items.Count() > 0
            count = Int((items.Count() + capacity - 1) / capacity)
            sectionIndex = m.homeSections.Count()
            m.homeSections.Push({title: category.title, first: m.rows.Count(), count: count})
            for offset = 0 to items.Count() - 1 step capacity
                page = []
                for i = offset to offset + capacity - 1
                    if i >= items.Count() then exit for
                    page.Push(items[i])
                end for
                m.rows.Push({title: category.title, section: sectionIndex, number: Int(offset / capacity) + 1, items: page})
            end for
        end if
    end for
    m.hs = {row: oldPage, cols: [], zone: "items", tabIndex: 0}
    if m.hs.row >= m.rows.Count() then m.hs.row = m.rows.Count() - 1
    if m.hs.row < 0 then m.hs.row = 0
    for each row in m.rows
        m.hs.cols.Push(0)
    end for
    if oldRow <> invalid
        for each section in m.homeSections
            if section.title = oldRow.title
                page = oldRow.number
                if page > section.count then page = section.count
                m.hs.row = section.first + page - 1
                exit for
            end if
        end for
        homeFocusRecipe(oldRecipe)
    end if
    if m.menuOpen = true or m.rows.Count() = 0 then m.hs.zone = "filter"
    homeBuildTabs()
    homeRender()
end sub

sub homeBuildTabs()
    removeKids(m.homeTabs)
    tabs = m.L.home.tabs
    count = m.homeSections.Count()
    m.homeTabNodes = []
    if count = 0 then return
    width = (tabs.w - (count - 1) * tabs.gap) / count
    for i = 0 to count - 1
        group = mkGroup(m.homeTabs, i * (width + tabs.gap), 0)
        border = mkRect(group, "0xB7915B63", 0, 0, width, tabs.h)
        fill = mkRect(group, "0x1A100AFF", 1, 1, width - 2, tabs.h - 2)
        mkLabel(group, m.homeSections[i].title, "serif", tabs.size, "0xF2DFC1FF", 0, 9, width, "center", 0)
        marker = mkRect(group, "0xBD8C57FF", 1, tabs.h - 4, width - 2, 3)
        m.homeTabNodes.Push({border: border, fill: fill, marker: marker})
    end for
end sub

sub homeRender()
    hs = m.hs
    row = invalid
    if hs.row < m.rows.Count() then row = m.rows[hs.row]
    cc = m.L.colors
    names = []
    for each name in m.D.ingredientFilters
        if m.homeAvoid.DoesExist(name) then names.Push(name)
    end for
    f = m.L.home.filter
    filterWidth = f.w
    if names.Count() > 0 then filterWidth = f.activeW
    m.homeFilterFocus.width = filterWidth + 4
    m.homeFilterBody.width = filterWidth
    m.homeFilterLabel.width = filterWidth
    m.homeFilterNote.translation = [f.x + filterWidth + 22, f.y + 8]
    m.homeFilterFocus.visible = hs.zone = "filter" and not m.timerBadgeFocused
    m.homeFilterLabel.text = "Filter recipes"
    m.homeFilterNote.text = ""
    if names.Count() > 0
        m.homeFilterLabel.text = "Filter recipes · Active"
        if names.Count() > 2
            m.homeFilterNote.text = "Avoiding " + names[0] + ", " + names[1] + " +" + (names.Count() - 2).ToStr() + " more"
        else
            m.homeFilterNote.text = "Avoiding " + names.Join(", ")
        end if
    end if
    m.homeFeature.visible = row <> invalid
    m.homeTotalLabel.visible = row <> invalid
    m.homeEmpty.visible = row = invalid
    m.homeSectionTitle.text = "Recipes"
    m.homePrevious.color = "0x947752FF"
    m.homeNext.color = "0x947752FF"
    if hs.row > 0 then m.homePrevious.color = "0x732E29FF"
    if hs.row < m.rows.Count() - 1 then m.homeNext.color = "0x732E29FF"
    m.homePageNumber.text = ""
    itemCount = 0
    if row <> invalid
        itemCount = row.items.Count()
        m.homeSectionTitle.text = row.title
        section = m.homeSections[row.section]
        if section.count > 1
            m.homePageNumber.text = "Section page " + row.number.ToStr() + " of " + section.count.ToStr()
        else
            m.homePageNumber.text = (hs.row + 1).ToStr() + " / " + m.rows.Count().ToStr()
        end if
    end if
    for i = 0 to m.homeItems.Count() - 1
        item = m.homeItems[i]
        item.group.visible = i < itemCount
        if item.group.visible
            recipe = recipeAt(row.items[i])
            focused = hs.zone = "items" and not m.timerBadgeFocused and hs.cols[hs.row] = i
            item.hi.visible = focused
            item.edge.visible = focused
            item.photo.uri = "pkg:/" + recipe.thumb
            item.title.text = recipe.title
            item.title.color = cc.ink
            if focused then item.title.color = "0x732E29FF"
            size = 32
            if Len(recipe.title) > 29 then size = 29
            item.title.font = uiFont("serifBold", size)
            item.desc.text = recipe.description
            item.time.text = recipe.totalText
        end if
    end for
    for i = 0 to m.homeTabNodes.Count() - 1
        tabNode = m.homeTabNodes[i]
        active = row <> invalid and row.section = i
        focused = hs.zone = "sections" and hs.tabIndex = i and not m.timerBadgeFocused
        tabNode.marker.visible = active
        tabNode.border.color = "0xB7915B63"
        tabNode.fill.color = "0x1A100AFF"
        if focused
            tabNode.border.color = "0xECD2A6FF"
            tabNode.fill.color = "0x774637FF"
        else if active
            tabNode.border.color = "0xD2A879FF"
            tabNode.fill.color = "0x54261FFF"
        end if
    end for
    if row <> invalid
        recipe = recipeAt(row.items[hs.cols[hs.row]])
        m.homePhoto.uri = "pkg:/" + recipe.image
        m.homeTitle.text = recipe.title
        size = 46
        if Len(recipe.title) > 30 then size = 42
        m.homeTitle.font = uiFont("serifBold", size)
        m.homeDescription.text = recipe.description
    end if
end sub

sub homeOpenFilter()
    if m.menuOpen then return
    m.hs.zone = "filter"
    homeRender()
    menuShowFilter()
end sub

sub homeFocusRecipe(rpos as integer)
    for r = 0 to m.rows.Count() - 1
        items = m.rows[r].items
        for c = 0 to items.Count() - 1
            if items[c] = rpos
                m.hs.row = r
                m.hs.cols[r] = c
                m.hs.zone = "items"
                return
            end if
        end for
    end for
end sub

function homeAdjacentRecipe(rpos as integer, direction as integer) as integer
    items = m.homeMatches
    n = items.Count()
    if n = 0 then return rpos
    for i = 0 to n - 1
        if items[i] = rpos then return items[(i + direction + n) mod n]
    end for
    return items[0]
end function

sub homeTurnPage(offset as integer)
    nextPage = m.hs.row + offset
    if m.menuOpen or nextPage < 0 or nextPage >= m.rows.Count() then return
    m.hs.row = nextPage
    m.hs.zone = "items"
    homeRender()
end sub

sub homeJumpSection(index as integer)
    if m.menuOpen then return
    m.hs.row = m.homeSections[index].first
    m.hs.zone = "items"
    homeRender()
end sub

sub homeActivate(cook as boolean)
    if m.menuOpen or m.hs.row >= m.rows.Count() then return
    row = m.rows[m.hs.row]
    recipeOpen(row.items[m.hs.cols[m.hs.row]])
    if cook then cookOpen(0)
end sub

function homeKey(key as string) as boolean
    hs = m.hs
    if m.timerBadge.visible and hs.zone = "filter" and (key = "up" or key = "right")
        cookBadgeFocus(true)
        return true
    end if
    if key = "back"
        m.top.exitApp = true
        return true
    end if
    if hs.zone = "filter"
        if key = "OK"
            homeOpenFilter()
        else if key = "down" and m.rows.Count() > 0
            hs.zone = "items"
        else
            return key = "up" or key = "down" or key = "left" or key = "right" or key = "play" or key = "rewind" or key = "fastforward"
        end if
    else if hs.zone = "sections"
        if key = "OK"
            homeJumpSection(hs.tabIndex)
        else if key = "up"
            hs.zone = "items"
        else if key = "left" or key = "rewind"
            if hs.tabIndex > 0 then hs.tabIndex = hs.tabIndex - 1
        else if key = "right" or key = "fastforward"
            if hs.tabIndex < m.homeSections.Count() - 1 then hs.tabIndex = hs.tabIndex + 1
        else
            return key = "down" or key = "play"
        end if
    else if key = "OK" or key = "play"
        homeActivate(key = "play")
        return true
    else if key = "up"
        if hs.cols[hs.row] > 0
            hs.cols[hs.row] = hs.cols[hs.row] - 1
        else
            hs.zone = "filter"
        end if
    else if key = "down"
        row = m.rows[hs.row]
        if hs.cols[hs.row] < row.items.Count() - 1
            hs.cols[hs.row] = hs.cols[hs.row] + 1
        else
            hs.zone = "sections"
            hs.tabIndex = row.section
        end if
    else if key = "left" or key = "rewind"
        homeTurnPage(-1)
        return true
    else if key = "right" or key = "fastforward"
        homeTurnPage(1)
        return true
    else
        return false
    end if
    homeRender()
    return true
end function
