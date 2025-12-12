////// Author: Nicolas Chourot
////// 2024
//////////////////////////////

const periodicRefreshPeriod = 10;
const accountTimeoutPeriod = 300;
const waitingGifTrigger = 2000;
const minKeywordLenth = 3;
const keywordsOnchangeDelay = 500;

let categories = [];
let selectedCategory = "";
let currentETag = "";
let periodic_Refresh_paused = false;
let postsPanel;
let itemLayout;
let waiting = null;
let showKeywords = false;
let keywordsOnchangeTimger = null;
let currentUser = null;
let usersManagementRefreshInterval = null;
let currentUsersETag = "";


Init_UI();
async function Init_UI() {
    currentUser = JSON.parse(sessionStorage.getItem('user'));
    updateUIForUser();
    
    // Initialize session timeout (5 minutes = 300 seconds)
    initTimeout(accountTimeoutPeriod, handleSessionTimeout);
    
    // Start timeout if user is logged in
    if (currentUser) {
        timeout();
    }
    
    // Reset timeout on user activity (only when not on forms)
    $(document).on('mousemove keypress click scroll', function() {
        if (currentUser && !periodic_Refresh_paused) {
            timeout();
        }
    });

    postsPanel = new PageManager('postsScrollPanel', 'postsPanel', 'postSample', renderPosts);
    $('#createPost').on("click", async function () {
        showCreatePostForm();
    });
    $('#abort').on("click", async function () {
        showPosts();
    });
    $('#aboutCmd').on("click", function () {
        showAbout();
    });
    $("#showSearch").on('click', function () {
        toggleShowKeywords();
        showPosts();
    });


    installKeywordsOnkeyupEvent();
    await showPosts();
    start_Periodic_Refresh();

    /* determine if elem is in viewport */
    $.fn.isInViewport = function () { /* insert a new method to jquery sizzle */
        var elementTop = $(this).offset().top;
        var elementBottom = elementTop + $(this).outerHeight();

        var viewportTop = $(window).scrollTop();
        var viewportBottom = viewportTop + $(window).height();

        return elementBottom > viewportTop && elementTop < viewportBottom;
    };
}

/////////////////////////// Search keywords UI //////////////////////////////////////////////////////////

function installKeywordsOnkeyupEvent() {
    $("#searchKeys").on('keyup', function () {
        clearTimeout(keywordsOnchangeTimger);
        /* Delay search by keywordsOnchangeDelay seconds in order to limit requests to server */
        keywordsOnchangeTimger = setTimeout(() => {
            cleanSearchKeywords();
            showPosts(true);
        }, keywordsOnchangeDelay);
    });
    $("#searchKeys").on('search', function () {
        showPosts(true);
    });
}
function cleanSearchKeywords() {
    /* Keep only keywords of 3 characters or more */
    let keywords = $("#searchKeys").val().trim().split(' ');
    let cleanedKeywords = "";
    keywords.forEach(keyword => {
        if (keyword.length >= minKeywordLenth) cleanedKeywords += keyword + " ";
    });
    $("#searchKeys").val(cleanedKeywords.trim());
}
function showSearchIcon() {
    $("#showSearch").show();
    if (showKeywords)
        $("#searchKeys").show();
    else
        $("#searchKeys").hide();
}
function hideSearchIcon() {
    $("#showSearch").hide();
    $("#searchKeys").hide();
}
function toggleShowKeywords() {
    showKeywords = !showKeywords;
    if (showKeywords) {
        $("#searchKeys").show();
        $("#searchKeys").focus();
    }
    else {
        $("#searchKeys").hide();
        showPosts(true);
    }
}

/////////////////////////// Views management ////////////////////////////////////////////////////////////

function updateUIForUser() {
    // Only show createPost button for superUsers (writeAccess === 2)
    if (currentUser && currentUser.Authorizations.writeAccess === 2) {
        $('#createPost').show();
    } else {
        $('#createPost').hide();
    }
    updateDropDownMenu();
}

function intialView() {
    // Show createPost based on user authorization (superUser only)
    if (currentUser && currentUser.Authorizations.writeAccess === 2) {
        $("#createPost").show();
    } else {
        $("#createPost").hide();
    }
    $('#menu').show();
    $('#commit').hide();
    $('#abort').hide();
    $('#form').hide();
    $('#form').empty();
    $('#aboutContainer').hide();
    $('#errorContainer').hide();

    showSearchIcon();
}
async function showPosts(reset = false) {
    intialView();
    $("#viewTitle").text("Fil de nouvelles");
    periodic_Refresh_paused = false;
    // Resume timeout when returning to posts view
    if (currentUser) {
        timeout();
    }
    await postsPanel.show(reset);
}
function hidePosts() {
    postsPanel.hide();
    hideSearchIcon();
    $("#createPost").hide();
    $('#menu').hide();
    periodic_Refresh_paused = true;
    stopUsersManagementRefresh();
}
function showForm() {
    hidePosts();
    $('#form').show();
    // Pause timeout when showing forms
    noTimeout();
    $('#commit').show();
    $('#abort').show();
}
function showError(message, details = "") {
    periodic_Refresh_paused = true;
    popupMessage(message);
}
function showCreatePostForm() {
    showForm();
    $("#viewTitle").text("Ajout");
    renderPostForm();
}
function showEditPostForm(id) {
    showForm();
    $("#viewTitle").text("Modification");
    renderEditPostForm(id);
}
function showDeletePostForm(id) {
    showForm();
    $("#viewTitle").text("Retrait");
    renderDeletePostForm(id);
}
function showAbout() {
    hidePosts();
    $('#commit').hide();
    $('#abort').show();
    $("#viewTitle").text("À propos...");
    $("#aboutContainer").show();
    // Pause timeout when viewing about page
    noTimeout();
}

function showUserManagement() {
    hidePosts();
    $('#commit').hide();
    $('#abort').show();
    $("#viewTitle").text("Gestion des usagers");
    $('#content').append($(`
        <div id="usersManagementPanel" class="content"></div>
    `));
    // Pause timeout when viewing user management
    noTimeout();
    
    // Start auto-refresh
    startUsersManagementRefresh();
}

function startUsersManagementRefresh() {
    // Clear any existing interval
    if (usersManagementRefreshInterval) {
        clearInterval(usersManagementRefreshInterval);
    }
    
    // Initial render
    renderUsersManagementPanel();
    
    // Refresh every 2 seconds
    usersManagementRefreshInterval = setInterval(async () => {
        renderUsersManagementPanel();
    }, 2000);
}

function stopUsersManagementRefresh() {
    if (usersManagementRefreshInterval) {
        clearInterval(usersManagementRefreshInterval);
        usersManagementRefreshInterval = null;
    }
}

async function renderUsersManagementPanel() {
    let users = await Posts_API.GetAll();
    
    if (!Posts_API.error && users) {
        let panel = $('#usersManagementPanel');
        panel.empty();
        panel.append($(`<h1>Gestion des usagers</h1>`));
        
        users.forEach(user => {
            // Skip rendering the current logged-in admin (to prevent self-management)
            if (user.Id === currentUser.Id) return;
            
            let readAccess = user.Authorizations.readAccess;
            let writeAccess = user.Authorizations.writeAccess;
            let isBlocked = readAccess < 0;
            let isVerified = user.VerifyCode === "verified";
            
            // Determine status icon
            let statusIcon = "fa-circle";
            let statusColor = "#ccc";
            
            if (isBlocked) {
                statusIcon = "fa-ban";
                statusColor = "red";
ç            }
            
            // Determine user type icon and text
            let userTypeIcon = "fa-user";
            let userTypeText = "Utilisateur";
            let userTypeColor = "#666";
            
            if (writeAccess === 3 || writeAccess === -3) {
                userTypeIcon = "fa-user-shield";
                userTypeText = "Administrateur";
                userTypeColor = "#d9534f";
            } else if (writeAccess === 2 || writeAccess === -2) {
                userTypeIcon = "fa-user-cog";
                userTypeText = "Super utilisateur";
                userTypeColor = "#5bc0de";
            }
            
            // Verification icon
            let verifyIcon = isVerified ? "fa-check-circle" : "fa-times-circle";
            let verifyColor = isVerified ? "green" : "red";
            let verifyTitle = isVerified ? "Compte vérifié" : "Compte non vérifié";
            let verifyClass = isVerified ? "" : "forceVerifyCmd";
            
            // Promote title
            let promoteTitle = "";
            if (writeAccess === 3 || writeAccess === -3) {
                promoteTitle = `Retirer les droits Administrateur de ${user.Name}`;
            } else if (writeAccess === 2 || writeAccess === -2) {
                promoteTitle = `Donner les droits Administrateur à ${user.Name}`;
            } else {
                promoteTitle = `Promouvoir ${user.Name} en Super utilisateur`;
            }
            
            // Block title
            let blockTitle = isBlocked ? `Débloquer le compte de ${user.Name}` : `Bloquer le compte de ${user.Name}`;

            panel.append($(`
                <div class="userPanel" style="display: flex; justify-content: space-between; align-items: center; margin: 8px; font-size: 14px; gap: 10px;">
                    <div style="display: flex; align-items: center; gap: 8px; cursor: default; min-width: 0; flex: 1; max-width: 300px;">
                        <div style="width: 50px; height: 50px; flex-shrink: 0; border-radius: 50%; background-image: url('${user.Avatar}'); background-size: cover; background-position: center;"></div>
                        <span title="${user.Email}" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${user.Name}</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 10px; flex-shrink: 0;">
                        <div class="blockCmd ico" style="text-align: center; cursor: pointer; width: 40px;" userId="${user.Id}" title="${blockTitle}">
                            <i class="fa ${statusIcon}" style="color: ${statusColor}; font-size: 20px;"></i>
                        </div>
                        <div class="promoteCmd icon" userId="${user.Id}" title="${promoteTitle}" style="display: flex; align-items: center; gap: 5px; cursor: pointer; white-space: nowrap; min-width: 130px;">
                            <i class="fa ${userTypeIcon}" style="color: ${userTypeColor}; font-size: 20px;"></i>
                            <span style="font-size: 11px; color: ${userTypeColor};">${userTypeText}</span>
                        </div>
                        <div class="${verifyClass}" userId="${user.Id}" title="${verifyTitle}" style="text-align: center; cursor: ${isVerified ? 'default' : 'pointer'}; width: 40px;">
                            <i class="fa ${verifyIcon}" style="color: ${verifyColor}; font-size: 20px;"></i>
                        </div>
                        <div class="deleteCmd icon" title="Effacer l'usager ${user.Name}" userId="${user.Id}" style="text-align: center; cursor: pointer; width: 40px;">
                            <i class="fa fa-trash" style="color: #d9534f; font-size: 20px;"></i>
                        </div>
                    </div>
                </div>
            `));
        });
        
        // Attach event handlers (always use .off() first)
        $('.deleteCmd').off();
        $('.deleteCmd').on('click', async function() {
            let userId = $(this).attr('userId');
            let userName = $(this).attr('title').replace('Effacer l\'usager ', '');
            if (confirm(`Voulez-vous vraiment effacer l'usager ${userName}?`)) {
                let success = await Posts_API.DeleteUser(userId);
                if (success) {
                    renderUsersManagementPanel();
                } else {
                    showError("Échec de la suppression de l'usager");
                }
            }
        });
        
        $('.promoteCmd').off();
        $('.promoteCmd').on('click', async function() {
            let userId = $(this).attr('userId');
            let title = $(this).attr('title');
            if (confirm(`${title}?`)) {
                let user = await Posts_API.Promote(userId);
                if (user) {
                    renderUsersManagementPanel();
                } else {
                    showError("Échec de la promotion de l'usager");
                }
            }
        });
        
        $('.blockCmd').off();
        $('.blockCmd').on('click', async function() {
            let userId = $(this).attr('userId');
            let title = $(this).attr('title');
            if (confirm(`${title}?`)) {
                let user = await Posts_API.Block(userId);
                if (user) {
                    renderUsersManagementPanel();
                } else {
                    showError("Échec du blocage/déblocage de l'usager");
                }
            }
        });

        $("#abort").on("click", function() {
            stopUsersManagementRefresh();
            $("#abort").off();
            $('#abort').on("click", async function () {
                showPosts();
            });
        })
    }
}
function showLoginForm(message = "", errorField = "") {
    showForm();
    $("#viewTitle").text("Connexion");
    renderLoginForm(message, errorField);
}
function showRegisterForm() {
    showForm();
    $("#viewTitle").text("Inscription");
    renderRegisterForm();
}
function showVerificationForm(user) {
    showForm();
    $("#viewTitle").text("Vérification");
    renderVerificationForm(user);
}
function showEditProfileForm() {
    showForm();
    $("#viewTitle").text("Modifier le profil");
    renderEditProfileForm();
}

//////////////////////////// Posts rendering /////////////////////////////////////////////////////////////

function start_Periodic_Refresh() {

    setInterval(async () => {
        if (!periodic_Refresh_paused) {
            updateVisiblePosts();
            let etag = await Posts_API.HEAD();
            if (currentETag != etag)
                currentETag = etag;
        }
    },
        periodicRefreshPeriod * 1000);
}

function updateVisiblePosts() {
    $('.post').each(async function () {
        if ($(this).isInViewport()) {
            updatePost($(this).attr('id'));
        }
    })
    compileCategories();
}

async function updatePost(postId) {
    let postElem = $(`.post[id=${postId}]`);
    let response = await Posts_API.Get(postId);
    if (!Posts_API.error) {
        let post = response.data;
        let wasExtended = $(`.postTextContainer[postid=${postId}]`).hasClass("showExtra");
        postElem.replaceWith(renderPost(post));
        if (wasExtended) {
            $(`.postTextContainer[postid=${postId}]`).addClass('showExtra');
            $(`.postTextContainer[postid=${postId}]`).removeClass('hideExtra');
            $(`.moreText[postid=${postId}]`).hide();
            $(`.lessText[postid=${postId}]`).show();
        }
    }
    linefeeds_to_Html_br(".postText");
    highlightKeywords();
    attach_Posts_UI_Events_Callback();
}
async function renderPosts(container, queryString) {
    addWaitingGif();

    let endOfData = false;
    queryString += "&sort=-date";
    compileCategories();
    if (selectedCategory != "") queryString += "&category=" + selectedCategory;
    if (showKeywords) {
        let keys = $("#searchKeys").val().replace(/[ ]/g, ',');
        if (keys !== "")
            queryString += "&keywords=" + $("#searchKeys").val().replace(/[ ]/g, ',')
    }
    let response = await Posts_API.GetQuery(queryString);
    if (!Posts_API.error) {
        currentETag = response.ETag;
        let Posts = response.data;
        if (Posts.length > 0) {
            Posts.forEach(Post => {
                container.append(renderPost(Post));
            });
        } else
            endOfData = true;
        linefeeds_to_Html_br(".postText");
        highlightKeywords();
        attach_Posts_UI_Events_Callback();
    } else {
        showError(Posts_API.currentHttpError);
    }
    removeWaitingGif();
    return endOfData;
}
function renderPost(post) {
    let date = convertToFrenchDate(UTC_To_Local(post.Date));
    
    // Check if current user can edit (superUser and owner)
    const isSuperUser = currentUser && currentUser.Authorizations.writeAccess === 2;
    const isAdmin = currentUser && currentUser.Authorizations.writeAccess >= 3;
    const isUser = currentUser && currentUser.Authorizations.writeAccess === 1;
    const isOwner = currentUser && post.OwnerId === currentUser.Id;
    
    const canEdit = isSuperUser && isOwner;
    const canDelete = isAdmin || (isSuperUser && isOwner);
    
    // Likes functionality (users and superUsers can interact, admin can only view)
    const canInteractWithLike = (isUser || isSuperUser) && currentUser;
    const showLikes = currentUser; // Show to all logged-in users including admin
    let userLike = null;
    let isLiked = false;
    
    if (currentUser && post.Likes) {
        userLike = post.Likes.find(like => like.UserId === currentUser.Id);
        isLiked = !!userLike;
    }
    
    const likeCount = post.Likes ? post.Likes.length : 0;
    const likeNames = post.Likes ? post.Likes.map(like => like.UserName).join("\n") : '';

    console.log(post);
    
    return $(`
        <div class="post" id="${post.Id}" etag="${currentETag}">
            <div class="postHeader">
                ${post.Category}
                <div style="margin-left: auto; display: flex; align-items: center; gap: 10px; flex-shrink: 0;">
                    ${canEdit ? `<span class="editCmd cmdIconSmall fa fa-pencil" postId="${post.Id}" title="Modifier nouvelle"></span>` : ''}
                    ${canDelete ? `<span class="deleteCmd cmdIconSmall fa fa-trash" postId="${post.Id}" title="Effacer nouvelle"></span>` : ''}
                    ${showLikes ? `
                        <span class="${canInteractWithLike ? 'likeCmd' : ''} cmdIconSmall fa${isLiked ? ' fa-thumbs-up' : 'r fa-thumbs-up'}" 
                              postId="${post.Id}" 
                              title="${likeNames || 'Aucun like'}"
                              style="cursor: ${canInteractWithLike ? 'pointer' : 'default'};"></span>
                        <span class="likeCount" 
                              postId="${post.Id}"
                              title="${likeNames || 'Aucun like'}"
                              style="cursor: default; user-select: none; min-width: 20px; text-align: center;">${likeCount}</span>
                    ` : ''}
                </div>
            </div>
            <div class="postTitle"> ${post.Title} </div>
            <img class="postImage" src='${post.Image}'/>
            <div class="postDate"> ${date} </div>
            <div postId="${post.Id}" class="postTextContainer hideExtra">
                <div class="postText" >${post.Text}</div>
            </div>
           
            <div class="postfooter">
                <span postId="${post.Id}" class="moreText cmdIconXSmall fa fa-angle-double-down" title="Afficher la suite"></span>
                <span postId="${post.Id}" class="lessText cmdIconXSmall fa fa-angle-double-up" title="Réduire..."></span>
            </div>         
        </div>
    `);
}
async function compileCategories() {
    categories = [];
    let response = await Posts_API.GetQuery("?fields=category&sort=category");
    if (!Posts_API.error) {
        let items = response.data;
        if (items != null) {
            items.forEach(item => {
                if (!categories.includes(item.Category))
                    categories.push(item.Category);
            })
            if (!categories.includes(selectedCategory))
                selectedCategory = "";
            updateDropDownMenu(categories);
        }
    }
}
function updateDropDownMenu() {
    let DDMenu = $("#DDMenu");
    let selectClass = selectedCategory === "" ? "fa-check" : "fa-fw";
    DDMenu.empty();

    // User info and logout if logged in, otherwise login/register
    if (currentUser) {
        DDMenu.append($(`
            <div class="dropdown-item menuItemLayout" style="display: flex; align-items: center; padding: 10px;">
                <div style="width: 50px; height: 50px; border-radius: 50%; background-image: url('${currentUser.Avatar}'); background-size: cover; background-position: center; margin-right: 10px;"></div>
                <strong>${currentUser.Name}</strong>
            </div>
        `));
        DDMenu.append($(`<div class="dropdown-divider"></div>`));
        
        // User management for admins only
        if (currentUser.Authorizations && currentUser.Authorizations.writeAccess === 3) {
            DDMenu.append($(`
                <div class="dropdown-item menuItemLayout" id="userManagementCmd">
                    <i class="menuIcon fa fa-users-cog mx-2"></i> Gestion des usagers
                </div>
            `));
            DDMenu.append($(`<div class="dropdown-divider"></div>`));
        }
        
        DDMenu.append($(`
            <div class="dropdown-item menuItemLayout" id="editProfileCmd">
                <i class="menuIcon fa fa-user-edit mx-2"></i> Modifier le profil
            </div>
        `));
        DDMenu.append($(`
            <div class="dropdown-item menuItemLayout" id="logoutCmd">
                <i class="menuIcon fa fa-sign-out mx-2"></i> Déconnexion
            </div>
        `));
        DDMenu.append($(`<div class="dropdown-divider"></div>`));
    } else {
        DDMenu.append($(`
            <div class="dropdown-item menuItemLayout" id="loginMenuCmd">
                <i class="menuIcon fa fa-sign-in mx-2"></i> Connexion
            </div>
        `));
        DDMenu.append($(`<div class="dropdown-divider"></div>`));
    }

    DDMenu.append($(`
        <div class="dropdown-item menuItemLayout" id="allCatCmd">
            <i class="menuIcon fa ${selectClass} mx-2"></i> Toutes les catégories
        </div>
        `));
    DDMenu.append($(`<div class="dropdown-divider"></div>`));
    categories.forEach(category => {
        selectClass = selectedCategory === category ? "fa-check" : "fa-fw";
        DDMenu.append($(`
            <div class="dropdown-item menuItemLayout category" id="allCatCmd">
                <i class="menuIcon fa ${selectClass} mx-2"></i> ${category}
            </div>
        `));
    })
    DDMenu.append($(`<div class="dropdown-divider"></div> `));
    DDMenu.append($(`
        <div class="dropdown-item menuItemLayout" id="aboutCmd">
            <i class="menuIcon fa fa-info-circle mx-2"></i> À propos...
        </div>
        `));

    $('#editProfileCmd').on("click", function () {
        showEditProfileForm();
    });
    $('#userManagementCmd').on("click", function () {
        showUserManagement();
    });
    $('#loginMenuCmd').on("click", function () {
        showLoginForm();
    });
    $('#logoutCmd').on("click", async function () {
        await logout();
    });
    $('#aboutCmd').on("click", function () {
        showAbout();
    });
    $('#allCatCmd').on("click", async function () {
        selectedCategory = "";
        await showPosts(true);
        updateDropDownMenu();
    });
    $('.category').on("click", async function () {
        selectedCategory = $(this).text().trim();
        await showPosts(true);
        updateDropDownMenu();
    });
}
function attach_Posts_UI_Events_Callback() {

    linefeeds_to_Html_br(".postText");

    // attach icon command click event callback
    $(".editCmd").off();
    $(".editCmd").on("click", function () {
        showEditPostForm($(this).attr("postId"));
    });
    $(".deleteCmd").off();
    $(".deleteCmd").on("click", function () {
        showDeletePostForm($(this).attr("postId"));
    });
    
    // Like/Unlike toggle
    $(".likeCmd").off();
    $(".likeCmd").on("click", async function () {
        const postId = $(this).attr("postId");
        
        // Like - toggle
        let like = await Posts_API.ToggleLike(postId);
        if (like) {
            // Refresh posts to update UI
            await showPosts();
        } else {
            showError(Posts_API.currentHttpError || "Erreur lors de la modification du like");
        }
    });
    
    $(".moreText").off();
    $(".moreText").click(function () {
        //$(`.commentsPanel[postId=${$(this).attr("postId")}]`).show();
        $(`.lessText[postId=${$(this).attr("postId")}]`).show();
        $(this).hide();
        $(`.postTextContainer[postId=${$(this).attr("postId")}]`).addClass('showExtra');
        $(`.postTextContainer[postId=${$(this).attr("postId")}]`).removeClass('hideExtra');
    })
    $(".lessText").off();
    $(".lessText").click(function () {
        //$(`.commentsPanel[postId=${$(this).attr("postId")}]`).hide();
        $(`.moreText[postId=${$(this).attr("postId")}]`).show();
        $(this).hide();
        postsPanel.scrollToElem($(this).attr("postId"));
        $(`.postTextContainer[postId=${$(this).attr("postId")}]`).addClass('hideExtra');
        $(`.postTextContainer[postId=${$(this).attr("postId")}]`).removeClass('hideExtra');
    })
}
function addWaitingGif() {
    clearTimeout(waiting);
    waiting = setTimeout(() => {
        postsPanel.itemsPanel.append($("<div id='waitingGif' class='waitingGifcontainer'><img class='waitingGif' src='/posts/Loading_icon.gif' /></div>'"));
    }, waitingGifTrigger)
}
function removeWaitingGif() {
    clearTimeout(waiting);
    $("#waitingGif").remove();
}

/////////////////////// Posts content manipulation ///////////////////////////////////////////////////////

function linefeeds_to_Html_br(selector) {
    $.each($(selector), function () {
        let postText = $(this);
        var str = postText.html();
        var regex = /[\r\n]/g;
        postText.html(str.replace(regex, "<br>"));
    })
}
function highlight(text, elem) {
    text = text.trim();
    if (text.length >= minKeywordLenth) {
        var innerHTML = elem.innerHTML;
        let startIndex = 0;

        while (startIndex < innerHTML.length) {
            var normalizedHtml = innerHTML.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            var index = normalizedHtml.indexOf(text, startIndex);
            let highLightedText = "";
            if (index >= startIndex) {
                highLightedText = "<span class='highlight'>" + innerHTML.substring(index, index + text.length) + "</span>";
                innerHTML = innerHTML.substring(0, index) + highLightedText + innerHTML.substring(index + text.length);
                startIndex = index + highLightedText.length + 1;
            } else
                startIndex = innerHTML.length + 1;
        }
        elem.innerHTML = innerHTML;
    }
}
function highlightKeywords() {
    if (showKeywords) {
        let keywords = $("#searchKeys").val().split(' ');
        if (keywords.length > 0) {
            keywords.forEach(key => {
                let titles = document.getElementsByClassName('postTitle');
                Array.from(titles).forEach(title => {
                    highlight(key, title);
                })
                let texts = document.getElementsByClassName('postText');
                Array.from(texts).forEach(text => {
                    highlight(key, text);
                })
            })
        }
    }
}

//////////////////////// Forms rendering /////////////////////////////////////////////////////////////////

async function renderEditPostForm(id) {
    $('#commit').show();
    addWaitingGif();
    let response = await Posts_API.Get(id)
    if (!Posts_API.error) {
        let Post = response.data;
        if (Post !== null)
            renderPostForm(Post);
        else
            showError("Post introuvable!");
    } else {
        showError(Posts_API.currentHttpError);
    }
    removeWaitingGif();
}
async function renderDeletePostForm(id) {
    let response = await Posts_API.Get(id)
    if (!Posts_API.error) {
        let post = response.data;
        if (post !== null) {
            let date = convertToFrenchDate(UTC_To_Local(post.Date));
            $("#form").append(`
                <div class="post" id="${post.Id}">
                <div class="postHeader">  ${post.Category} </div>
                <div class="postTitle ellipsis"> ${post.Title} </div>
                <img class="postImage" src='${post.Image}'/>
                <div class="postDate"> ${date} </div>
                <div class="postTextContainer showExtra">
                    <div class="postText">${post.Text}</div>
                </div>
            `);
            linefeeds_to_Html_br(".postText");
            // attach form buttons click event callback
            $('#commit').off();
            $('#commit').on("click", async function () {
                await Posts_API.DeletePost(post.Id);
                if (!Posts_API.error) {
                    await showPosts();
                }
                else {
                    console.log(Posts_API.currentHttpError)
                    showError(Posts_API.currentHttpError);
                }
            });
            $('#cancel').off();
            $('#cancel').on("click", async function () {
                await showPosts();
            });

        } else {
            showError("Post introuvable!");
        }
    } else
        showError(Posts_API.currentHttpError);
}
function newPost() {
    let Post = {};
    Post.Id = 0;
    Post.Title = "";
    Post.Text = "";
    Post.Image = "news-logo-upload.png";
    Post.Category = "";
    return Post;
}
function renderPostForm(post = null) {
    let create = post == null;
    if (create) post = newPost();
    $("#form").show();
    $("#form").empty();
    $("#form").append(`
        <form class="form" id="postForm">
            <input type="hidden" name="Id" value="${post.Id}"/>
             <input type="hidden" name="Date" value="${post.Date}"/>
            <label for="Category" class="form-label">Catégorie </label>
            <input 
                class="form-control"
                name="Category"
                id="Category"
                placeholder="Catégorie"
                required
                value="${post.Category}"
            />
            <label for="Title" class="form-label">Titre </label>
            <input 
                class="form-control"
                name="Title" 
                id="Title" 
                placeholder="Titre"
                required
                RequireMessage="Veuillez entrer un titre"
                InvalidMessage="Le titre comporte un caractère illégal"
                value="${post.Title}"
            />
            <label for="Url" class="form-label">Texte</label>
             <textarea class="form-control" 
                          name="Text" 
                          id="Text"
                          placeholder="Texte" 
                          rows="9"
                          required 
                          RequireMessage = 'Veuillez entrer une Description'>${post.Text}</textarea>

            <label class="form-label">Image </label>
            <div class='imageUploaderContainer'>
                <div class='imageUploader' 
                     newImage='${create}' 
                     controlId='Image' 
                     imageSrc='${post.Image}' 
                     waitingImage="/posts/Loading_icon.gif">
                </div>
            </div>
            <div id="keepDateControl">
                <input type="checkbox" name="keepDate" id="keepDate" class="checkbox" checked>
                <label for="keepDate"> Conserver la date de création </label>
            </div>
            <input type="submit" value="Enregistrer" id="savePost" class="btn btn-primary displayNone">
        </form>
    `);
    if (create) $("#keepDateControl").hide();

    initImageUploaders();
    initFormValidation(); // important do to after all html injection!

    $("#commit").off();
    $("#commit").click(function () {
        return $('#savePost').trigger("click");
    });
    $('#postForm').off();
    $('#postForm').on("submit", async function (event) {
        event.preventDefault();
        let post = getFormData($("#postForm"));
        if (post.Category != selectedCategory)
            selectedCategory = "";
        if (create || !('keepDate' in post))
            post.Date = Local_to_UTC(Date.now());
        delete post.keepDate;
        post = await Posts_API.Save(post, create);
        if (!Posts_API.error) {
            await showPosts();
            postsPanel.scrollToElem(post.Id);
        }
        else
            showError(Posts_API.currentHttpError);
    });
    $('#cancel').off();
    $('#cancel').on("click", async function () {
        await showPosts();
    });
}
function getFormData($form) {
    // prevent html injections
    const removeTag = new RegExp("(<[a-zA-Z0-9]+>)|(</[a-zA-Z0-9]+>)", "g");
    var jsonObject = {};
    // grab data from all controls
    $.each($form.serializeArray(), (index, control) => {
        jsonObject[control.name] = control.value.replace(removeTag, "");
    });
    return jsonObject;
}


async function renderError(message) {
    await Posts_API.logout();
    updateDropDownMenu();
    switch (Posts_API.currentStatus) {
        case 401:
        case 403:
        case 405:
            message = "Accès refusé...Expiration de votre session. Veuillez vous reconnecter.";

            renderLoginForm();
            break;
        case 404: message = "Ressource introuvable..."; break;
        case 409: message = "Ressource conflictuelle..."; break;
        default: if (!message) message = "Un problème est survenu...";
    }

    $("#form").empty();
    $("#form").append(
        $(`
             <fieldset>
                <legend><b>Une erreur est survenue</b></legend>
                <div class="errorContainer">
                    ${message}
                </div>
                <hr>
                <div class="form">
                    <button id="connectCmd" class="form-control btn-primary">Connexion</button>
                </div>
            </fieldset>
        `)
    );
}

/////////////////////////// Login & Register Forms ////////////////////////////////////////////////////////////

function renderLoginForm(message = "", errorField = "", emailValue = "") {
    $("#form").show();
    $("#form").empty();
    $("#form").append(`
        <form class="form" id="loginForm">
            <fieldset>
                <legend>Connexion</legend>
                ${message ? `<div class="alert alert-info" role="alert">${message}</div>` : ''}
                <div class="form-group">
                    <label for="Email">Courriel</label>
                    <input type="email" class="form-control ${errorField === 'email' ? 'is-invalid' : ''}" id="Email" name="Email" value="${emailValue}" required>
                    ${errorField === 'email' ? '<div class="invalid-feedback" style="display: block;">Courriel introuvable</div>' : ''}
                </div>
                <div class="form-group">
                    <label for="Password">Mot de passe</label>
                    <input type="password" class="form-control ${errorField === 'password' ? 'is-invalid' : ''}" id="Password" name="Password" required>
                    ${errorField === 'password' ? '<div class="invalid-feedback" style="display: block;">Mot de passe incorrect</div>' : ''}
                </div>
                <hr>
                <input id="login" type="submit" value="Connexion" class="btn btn-primary form-control" style="margin-bottom: 10px;">
                <button type="button" id="showRegisterFromLogin" class="btn btn-secondary form-control">Créer un compte</button>
            </fieldset>
        </form>
    `);

    $("#commit").off();
    $("#commit").click(function () {
        return $('#login').trigger("click");
    });

    $('#loginForm').off();
    $('#loginForm').on("submit", async function (event) {
        event.preventDefault();
        let email = $('#Email').val();
        let password = $('#Password').val();

        let token = await Posts_API.Login(email, password);
        if (!Posts_API.error && token) {
            console.log(token);
            // Check if user needs verification
            if (token.User.VerifyCode !== "verified") {
                showVerificationForm(token.User);
            } else {
                if (token.User.VerifyCode === "verified") {
                    currentUser = token.User;
                    sessionStorage.setItem('user', JSON.stringify(currentUser));
                    sessionStorage.setItem('token', token.Access_token);
                    updateUIForUser();
                    timeout(); // Start session timeout
                    showPosts();
                } else {
                    showError("Échec de la connexion");
                }
            }
        } else {
            // Show specific error messages based on status code
            if (Posts_API.currentStatus === 481) {
                // Email not found - show error in form
                renderLoginForm("", "email", email);
            } else if (Posts_API.currentStatus === 482) {
                // Wrong password - show error in form
                renderLoginForm("", "password", email);
            } else if (Posts_API.currentStatus === 401) {
                showError("Compte bloqué par un administrateur");
            } else if (Posts_API.currentStatus === 0 || Posts_API.currentStatus === 503) {
                showError("Le serveur ne répond pas");
            } else {
                showError("Échec de la connexion");
            }
        }
    });

    $('#showRegisterFromLogin').off();
    $('#showRegisterFromLogin').on("click", function () {
        showRegisterForm();
    });
}

function renderRegisterForm() {
    $("#form").show();
    $("#form").empty();
    $("#form").append(`
        <form class="form" id="registerForm">
            <fieldset>
                <legend>Inscription</legend>
                
                <fieldset class="border p-3 mb-3">
                    <legend class="w-auto px-2">Nom</legend>
                    <input 
                        type="text" 
                        class="form-control Alpha" 
                        id="Name" 
                        name="Name" 
                        placeholder="Nom"
                        required
                        RequireMessage="Veuillez entrer votre nom"
                        InvalidMessage="Le nom comporte un caractère illégal"
                    />
                </fieldset>
                
                <fieldset class="border p-3 mb-3">
                    <legend class="w-auto px-2">Courriel</legend>
                    <input 
                        type="email" 
                        class="form-control Email mb-2" 
                        id="Email" 
                        name="Email" 
                        placeholder="Courriel"
                        required
                        RequireMessage="Veuillez entrer votre courriel"
                        InvalidMessage="Veuillez entrer un courriel valide"
                        CustomErrorMessage="Ce courriel est déjà utilisé"
                    />
                    <input 
                        type="email" 
                        class="form-control Email MatchedInput" 
                        id="EmailConfirm" 
                        matchedInputId="Email"
                        placeholder="Confirmation du courriel"
                        required
                        RequireMessage="Veuillez confirmer votre courriel"
                        InvalidMessage="Les courriels ne correspondent pas"
                    />
                </fieldset>
                
                <fieldset class="border p-3 mb-3">
                    <legend class="w-auto px-2">Mot de passe</legend>
                    <input 
                        type="password" 
                        class="form-control mb-2" 
                        id="Password" 
                        name="Password" 
                        placeholder="Mot de passe"
                        required
                        RequireMessage="Veuillez entrer un mot de passe"
                        InvalidMessage="Le mot de passe doit contenir au moins 6 caractères"
                    />
                    <input 
                        type="password" 
                        class="form-control MatchedInput" 
                        id="PasswordConfirm" 
                        matchedInputId="Password"
                        placeholder="Confirmation du mot de passe"
                        required
                        RequireMessage="Veuillez confirmer votre mot de passe"
                        InvalidMessage="Les mots de passe ne correspondent pas"
                    />
                </fieldset>
                
                <fieldset class="border p-3 mb-3">
                    <legend class="w-auto px-2">Avatar</legend>
                    <div class='imageUploader' 
                         newImage='true' 
                         controlId='Avatar' 
                         imageSrc='https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&s=200' 
                         waitingImage="/posts/Loading_icon.gif">
                    </div>
                </fieldset>
                
                <hr>
                <input type="submit" value="S'inscrire" id="registerSubmit" class="btn btn-primary">
                <input type="button" value="Annuler" id="cancelRegister" class="btn btn-secondary">
            </fieldset>
        </form>
    `);

    initImageUploaders();
    initFormValidation();

    // Add hidden Id field for conflict validation (0 for new user)
    $('#registerForm').append('<input type="hidden" id="Id" name="Id" value="0">');

    // Add email conflict validation
    addConflictValidation(Posts_API.checkConflictURL(), 'Email', 'registerSubmit');

    $("#commit").off();
    $("#commit").click(function () {
        return $('#registerSubmit').trigger("click");
    });

    $('#cancelRegister').off();
    $('#cancelRegister').on("click", function () {
        showLoginForm();
    });

    $('#registerForm').off();
    $('#registerForm').on("submit", async function (event) {
        event.preventDefault();
        let data = getFormData($(this));

        let user = await Posts_API.Register(data);
        if (!Posts_API.error && user) {
            showLoginForm("Votre compte a été créé. Veuillez prendre vos courriels pour récupérer le code de vérification qui vous sera demandé lors de votre prochaine connexion.");
        } else {
            showError(Posts_API.currentHttpError || "Échec de l'inscription");
        }
    });
}

function renderVerificationForm(user) {
    $("#form").show();
    $("#form").empty();
    $("#form").append(`
        <form class="form" id="verificationForm">
            <fieldset>
                <legend>Vérification du compte</legend>
                <p class="alert alert-info">
                    Veuillez entrer le code de vérification que vous avez reçu par courriel.
                </p>
                <div class="form-group">
                    <label for="VerificationCode">Code de vérification</label>
                    <input 
                        type="text" 
                        class="form-control" 
                        id="VerificationCode" 
                        name="VerificationCode" 
                        placeholder="Code à 6 chiffres"
                        pattern="[0-9]{6}"
                        required
                        RequireMessage="Veuillez entrer le code de vérification"
                        InvalidMessage="Le code doit contenir 6 chiffres"
                    />
                </div>
                <hr>
                <input id="verifyAccount" type="submit" value="Vérifier" class="btn btn-primary form-control" style="margin-bottom: 10px;">
                <button type="button" id="cancelVerification" class="btn btn-secondary form-control">Annuler</button>
            </fieldset>
        </form>
    `);

    initFormValidation();

    $("#commit").off();
    $("#commit").click(function () {
        return $('#verifyAccount').trigger("click");
    });

    $('#cancelVerification').off();
    $('#cancelVerification').on("click", function () {
        showLoginForm();
    });

    $('#verificationForm').off();
    $('#verificationForm').on("submit", async function (event) {
        event.preventDefault();
        let code = $('#VerificationCode').val();

        let verifiedUser = await Posts_API.Verify(user.Id, code);
        if (!Posts_API.error && verifiedUser) {
            // Verification successful, need to login again to get new token
            noTimeout(); // Stop timeout until next login
            showLoginForm("Votre compte a été vérifié avec succès! Veuillez vous reconnecter.");
        } else {
            showError(Posts_API.currentHttpError || "Code de vérification invalide");
        }
    });
}

function renderEditProfileForm() {
    $("#form").show();
    $("#form").empty();
    $("#form").append(`
        <form class="form" id="editProfileForm">
            <fieldset>
                <legend>Modifier le profil</legend>
                
                <fieldset class="border p-3 mb-3">
                    <legend class="w-auto px-2">Nom</legend>
                    <input 
                        type="text" 
                        class="form-control Alpha" 
                        id="Name" 
                        name="Name" 
                        placeholder="Nom"
                        value="${currentUser.Name}"
                        required
                        RequireMessage="Veuillez entrer votre nom"
                        InvalidMessage="Le nom comporte un caractère illégal"
                    />
                </fieldset>
                
                <fieldset class="border p-3 mb-3">
                    <legend class="w-auto px-2">Courriel</legend>
                    <input 
                        type="email" 
                        class="form-control Email mb-2" 
                        id="Email" 
                        name="Email" 
                        placeholder="Courriel"
                        value="${currentUser.Email}"
                        required
                        RequireMessage="Veuillez entrer votre courriel"
                        InvalidMessage="Veuillez entrer un courriel valide"
                        CustomErrorMessage="Ce courriel est déjà utilisé"
                    />
                    <input 
                        type="email" 
                        class="form-control Email MatchedInput" 
                        id="EmailConfirm" 
                        matchedInputId="Email"
                        placeholder="Confirmation du courriel"
                        value="${currentUser.Email}"
                        required
                        RequireMessage="Veuillez confirmer votre courriel"
                        InvalidMessage="Les courriels ne correspondent pas"
                    />
                </fieldset>
                
                <fieldset class="border p-3 mb-3">
                    <legend class="w-auto px-2">Mot de passe (laisser vide pour ne pas changer)</legend>
                    <input 
                        type="password" 
                        class="form-control mb-2" 
                        id="Password" 
                        name="Password" 
                        placeholder="Nouveau mot de passe (optionnel)"
                    />
                    <input 
                        type="password" 
                        class="form-control MatchedInput" 
                        id="PasswordConfirm" 
                        matchedInputId="Password"
                        placeholder="Confirmation du mot de passe"
                    />
                </fieldset>
                
                <fieldset class="border p-3 mb-3">
                    <legend class="w-auto px-2">Avatar</legend>
                    <div class='imageUploader' 
                         newImage='false' 
                         controlId='Avatar' 
                         imageSrc='${currentUser.Avatar}' 
                         waitingImage="/posts/Loading_icon.gif">
                    </div>
                </fieldset>
                
                <hr>
                <input type="submit" value="Enregistrer" id="editProfileSubmit" class="btn btn-primary form-control" style="margin-bottom: 10px;">
                <button type="button" id="cancelEditProfile" class="btn btn-secondary form-control" style="margin-bottom: 10px;">Annuler</button>
                <button type="button" id="deleteAccountBtn" class="btn btn-danger form-control">Effacer le compte</button>
            </fieldset>
        </form>
    `);

    initImageUploaders();
    initFormValidation();
    
    // Add hidden Id field for conflict validation
    $('#editProfileForm').append(`<input type="hidden" id="Id" name="Id" value="${currentUser.Id}">`);
    
    // Add email conflict validation
    addConflictValidation(Posts_API.ACCOUNTS_ACTIONS_URL() + '/conflict', 'Email', 'editProfileSubmit');

    $("#commit").off();
    $("#commit").click(function () {
        return $('#editProfileSubmit').trigger("click");
    });

    $('#deleteAccountBtn').off();
    $('#deleteAccountBtn').on("click", function () {
        renderDeleteAccountConfirmation();
    });

    $('#cancelEditProfile').off();
    $('#cancelEditProfile').on("click", async function () {
        showPosts();
    });

    $('#editProfileForm').off();
    $('#editProfileForm').on("submit", async function (event) {
        event.preventDefault();
        let data = getFormData($(this));
        let originalEmail = currentUser.Email;
        
        let updatedUser = await Posts_API.Modify(data);
        if (!Posts_API.error && updatedUser) {
            // If email changed, user needs to verify and login again
            if (data.Email !== originalEmail) {
                await logout();
                showLoginForm("Votre courriel a été modifié. Un code de vérification a été envoyé à votre nouvelle adresse. Veuillez vous reconnecter.");
            } else {
                // Update current user with new data
                currentUser = updatedUser;
                sessionStorage.setItem('user', JSON.stringify(currentUser));
                updateUIForUser();
                popupMessage("Modification du profil réussie!");
                await showPosts();
            }
        } else {
            showError(Posts_API.currentHttpError || "Échec de la modification du profil");
        }
    });
}

function renderDeleteAccountConfirmation() {
    $("#form").empty();
    $("#form").append(`
        <div class="form">
            <fieldset>
                <legend>Confirmation</legend>
                <p class="alert alert-warning">
                    <i class="fa fa-exclamation-triangle"></i>
                    Voulez-vous vraiment effacer votre compte?
                </p>
                <p class="text-muted">
                    Cette action est irréversible. Tous vos posts et likes seront également supprimés.
                </p>
                <hr>
                <button type="button" id="confirmDeleteAccount" class="btn btn-danger form-control" style="margin-bottom: 10px;">Effacer mon compte</button>
                <button type="button" id="cancelDeleteAccount" class="btn btn-secondary form-control">Annuler</button>
            </fieldset>
        </div>
    `);

    $("#commit").off();
    $("#commit").click(function () {
        return $('#confirmDeleteAccount').trigger("click");
    });

    $('#confirmDeleteAccount').off();
    $('#confirmDeleteAccount').on("click", async function () {
        let success = await Posts_API.DeleteUser(currentUser.Id);
        if (!Posts_API.error && success) {
            currentUser = null;
            sessionStorage.removeItem('user');
            sessionStorage.removeItem('token');
            updateUIForUser();
            popupMessage("Votre compte a été supprimé.");
            showPosts();
        } else {
            showError(Posts_API.currentHttpError || "Échec de la suppression du compte");
        }
    });

    $('#cancelDeleteAccount').off();
    $('#cancelDeleteAccount').on("click", function () {
        renderEditProfileForm();
    });
}

async function handleSessionTimeout() {
    // Called when session expires
    if (currentUser) {
        await Posts_API.Logout(currentUser.Id);
        currentUser = null;
        sessionStorage.removeItem('user');
        sessionStorage.removeItem('token');
        updateUIForUser();
        noTimeout(); // Stop the timeout
        showLoginForm("Votre session est expirée, veuillez vous reconnecter");
    }
}

async function logout() {
    if (currentUser) {
        await Posts_API.Logout(currentUser.Id);
        currentUser = null;
        sessionStorage.removeItem('user');
        sessionStorage.removeItem('token');
        updateUIForUser();
        noTimeout(); // Stop the timeout
        popupMessage("Vous avez été déconnecté");
        showPosts();
    }
}
