import AccessControl from '../accessControl.js';
import PostModel from '../models/post.js';
import Repository from '../models/repository.js';
import Controller from './Controller.js';
import PostLikeModel from '../models/postLike.js';

export default class PostsController extends Controller {
    constructor(HttpContext) {
        super(HttpContext, new Repository(new PostModel()));
        this.postLikesRepository = new Repository(new PostLikeModel());
    }
    post(data) {
        // Must be a superUser to create a post
        if (this.HttpContext.authorizations?.writeAccess === AccessControl.superUser().writeAccess) {
            // The owner of the post is the authenticated user
            data.OwnerId = this.HttpContext.user.Id;
            data = this.repository.add(data);
            if (this.repository.model.state.isValid) {
                this.HttpContext.response.created(data);
            } else {
                if (this.repository.model.state.inConflict)
                    this.HttpContext.response.conflict(this.repository.model.state.errors);
                else
                    this.HttpContext.response.badRequest(this.repository.model.state.errors);
            }
        } else
            this.HttpContext.response.unAuthorized("Unauthorized access");
    }
    put(data) {
        // Must be a superUser and the owner of the post to update it
        const isSuperUser = this.HttpContext.authorizations?.writeAccess === AccessControl.superUser().writeAccess;
        const userId = this.HttpContext.user ? this.HttpContext.user.Id : null;

        if (isSuperUser) {
            const post = this.repository.get(this.HttpContext.path.id);
            if (post) {
                const isOwner = post.OwnerId === userId;
                if (isOwner) {
                    data.OwnerId = userId;
                    data = this.repository.update(this.HttpContext.path.id, data);
                    if (this.repository.model.state.isValid) {
                        this.HttpContext.response.accepted(data);
                    } else {
                        if (this.repository.model.state.notFound) {
                            this.HttpContext.response.notFound(this.repository.model.state.errors);
                        } else {
                            if (this.repository.model.state.inConflict) {
                                this.HttpContext.response.conflict(this.repository.model.state.errors);
                            } else {
                                this.HttpContext.response.badRequest(this.repository.model.state.errors);
                            }
                        }
                    }
                } else {
                    this.HttpContext.response.unAuthorized("Unauthorized access");
                }
            } else {
                this.HttpContext.response.notFound("Resource not found.");
            }
        } else {
            this.HttpContext.response.unAuthorized("Unauthorized access");
        }
    }
    remove(id) {
        const userAuth = this.HttpContext.authorizations;
        const userId = this.HttpContext.user ? this.HttpContext.user.Id : null;
        // Must be an admin or a superUser who is the owner of the post to remove it
        const isAdmin = userAuth?.writeAccess === AccessControl.admin().writeAccess;
        const isSuperUser = userAuth?.writeAccess === AccessControl.superUser().writeAccess;

        if (isAdmin || isSuperUser) {
            const post = this.repository.get(id);
            if (post) {
                const isOwner = post.OwnerId === userId;
                if (isAdmin || isOwner) {
                    // remove all postLikes associated with this post
                    const postLikes = this.postLikesRepository.getAll();
                    for (const postLike of postLikes) {
                        if (postLike.PostId === id) {
                            this.postLikesRepository.remove(postLike.Id);
                        }
                    }
                    if (this.repository.remove(id)) {
                        this.HttpContext.response.deleted();
                    } else {
                        this.HttpContext.response.notFound("Resource not found.");
                    }
                } else {
                    this.HttpContext.response.unAuthorized("Unauthorized access");
                }
            } else {
                this.HttpContext.response.notFound("Resource not found.");
            }
        } else {
            this.HttpContext.response.unAuthorized("Unauthorized access");
        }
    }
}