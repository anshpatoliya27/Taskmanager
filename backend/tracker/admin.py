from django.contrib import admin
from .models import CustomRole, Meeting, Task, Workspace, WorkspaceMembership

admin.site.register(Workspace)
admin.site.register(CustomRole)
admin.site.register(WorkspaceMembership)
admin.site.register(Meeting)
admin.site.register(Task)
